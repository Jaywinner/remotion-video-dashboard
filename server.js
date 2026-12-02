import express from 'express';
import cors from 'cors';
import multer from 'multer';
import os from 'os';
import { mkdir, readFile, writeFile, unlink } from 'fs/promises';
import { join, dirname, extname } from 'path';
import { randomUUID } from 'crypto';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { execSync } from 'child_process';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { synthesizeCustomAudio } from './soundGenerator.js';
import { ensureAudioLibrary, matchAudioTrack, CURATED_TRACKS } from './audioLibrary.js';
import { VOICES, VOICE_STYLES, generateVoiceover, generateMultiSpeakerVoiceover } from './ttsEngine.js';
import { generateScript, parseNarrationTurns } from './scriptGenerator.js';
import { directVideoPrompt } from './aiDirector.js';
import { populatePlanMediaAssets } from './imageGenerator.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const VIDEO_DIR = fs.existsSync(join(__dirname, 'video')) ? join(__dirname, 'video') : join(__dirname, '..', 'video');
const REMOTION_ENTRY = join(VIDEO_DIR, 'src', 'index.ts');
const OUTPUT_DIR = join(__dirname, 'output');
const UPLOADS_DIR = join(OUTPUT_DIR, 'uploads');
const GENERATED_DIR = join(OUTPUT_DIR, 'generated');
const MANIFEST_FILE = join(OUTPUT_DIR, 'videos.json');
const AUDIO_OUTPUT_DIR = join(VIDEO_DIR, 'public', 'audio');
const PORT = Number(process.env.PORT || process.env.DASHBOARD_PORT || 3002);
const GEMINI_MODEL = 'gemini-3.5-flash';

// Ensure directories exist
await mkdir(OUTPUT_DIR, { recursive: true });
await mkdir(UPLOADS_DIR, { recursive: true });
await mkdir(GENERATED_DIR, { recursive: true });
await mkdir(AUDIO_OUTPUT_DIR, { recursive: true });

// Setup Multer for audio & video uploads
const audioStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = extname(file.originalname) || '.mp3';
    cb(null, `audio-${randomUUID()}${ext}`);
  },
});
const uploadAudio = multer({
  storage: audioStorage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('audio/') || file.originalname.match(/\.(mp3|wav|m4a|aac|ogg|flac)$/i)) {
      cb(null, true);
    } else {
      cb(new Error('Please upload an audio file (MP3, WAV, etc.)'));
    }
  },
});

const videoStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = extname(file.originalname) || '.mp4';
    cb(null, `video-${randomUUID()}${ext}`);
  },
});
const uploadVideo = multer({
  storage: videoStorage,
  limits: { fileSize: 500 * 1024 * 1024 }, // 500MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('video/') || file.originalname.match(/\.(mp4|mov|webm|mkv|avi)$/i)) {
      cb(null, true);
    } else {
      cb(new Error('Please upload a video file (MP4, MOV, etc.)'));
    }
  },
});

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use('/videos', express.static(OUTPUT_DIR));
app.use('/uploads', express.static(UPLOADS_DIR));
app.use('/generated', express.static(GENERATED_DIR));
app.use('/audio', express.static(join(VIDEO_DIR, 'public', 'audio')));

const DIST_DIR = join(__dirname, 'dist');
app.use(express.static(DIST_DIR));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/videos') || req.path.startsWith('/uploads') || req.path.startsWith('/generated')) {
    return next();
  }
  res.sendFile(join(DIST_DIR, 'index.html'), (err) => {
    if (err) next();
  });
});

const PREBUILT_BUNDLE_DIR = join(__dirname, 'remotion-bundle');
const IS_CLOUD_LOW_MEM = Boolean(process.env.RENDER) || os.totalmem() < 2 * 1024 ** 3;
const RENDER_CHROMIUM_OPTIONS =
  process.platform === 'linux'
    ? {
        gl: 'swangle',
        disableWebSecurity: true,
        flags: {
          'disable-dev-shm-usage': true,
          'no-sandbox': true,
          'disable-setuid-sandbox': true,
          'disk-cache-size': '33554432',
          'js-flags': '--max-old-space-size=192',
        },
      }
    : undefined;

let bundlePromise = null;
const jobs = new Map();

function getBundleLocation(onProgress) {
  if (fs.existsSync(join(PREBUILT_BUNDLE_DIR, 'index.html'))) {
    return Promise.resolve(PREBUILT_BUNDLE_DIR);
  }
  if (!bundlePromise) {
    bundlePromise = bundle({
      entryPoint: REMOTION_ENTRY,
      publicDir: join(VIDEO_DIR, 'public'),
      onProgress: (pct) => {
        if (onProgress) onProgress(pct);
      },
    }).catch((err) => {
      bundlePromise = null;
      throw err;
    });
  }
  return bundlePromise;
}

async function readManifest() {
  try {
    const raw = await readFile(MANIFEST_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

async function saveToManifest(entry) {
  await mkdir(OUTPUT_DIR, { recursive: true });
  const list = await readManifest();
  // If entry with same ID already exists, update it, otherwise prepend
  const idx = list.findIndex((item) => item.id === entry.id);
  if (idx >= 0) {
    list[idx] = entry;
  } else {
    list.unshift(entry);
  }
  await writeFile(MANIFEST_FILE, JSON.stringify(list.slice(0, 100), null, 2), 'utf-8');
}

/**
 * Measure audio duration using ffprobe
 */
function getAudioDuration(filePath) {
  try {
    const out = execSync(
      `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${filePath}"`,
      { encoding: 'utf-8' }
    );
    const dur = parseFloat(out.trim());
    if (!isNaN(dur) && dur > 0) return Math.ceil(dur);
  } catch (err) {
    console.warn('ffprobe duration check failed:', err.message);
  }
  return 15;
}

/**
 * Measure video width, height, duration
 */
function getVideoMetadata(filePath) {
  try {
    const out = execSync(
      `ffprobe -v error -select_streams v:0 -show_entries stream=width,height -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${filePath}"`,
      { encoding: 'utf-8' }
    ).trim().split('\n').filter(Boolean);
    const width = parseInt(out[0], 10) || 1920;
    const height = parseInt(out[1], 10) || 1080;
    const durRaw = parseFloat(out[2]);
    const durationSeconds = !isNaN(durRaw) && durRaw > 0 ? Math.ceil(durRaw) : getAudioDuration(filePath);
    return { width, height, durationSeconds };
  } catch (err) {
    return { width: 1920, height: 1080, durationSeconds: 15 };
  }
}

/**
 * Fast & robust audio muxer / mixer with FFmpeg.
 * Supports:
 * 1. Voiceover only
 * 2. Background music only
 * 3. Both: voiceover (100% vol) + background music (ducked down to 20%), looping music if needed.
 */
function muxVideoWithAudio({
  videoPath,
  voiceoverPath,
  bgMusicPath,
  outputPath,
  bgMusicVolume = 0.2,
}) {
  try {
    if (voiceoverPath && bgMusicPath) {
      execSync(
        `ffmpeg -y -i "${videoPath}" -i "${voiceoverPath}" -stream_loop -1 -i "${bgMusicPath}" ` +
          `-filter_complex "[1:a]volume=1.0[v];[2:a]volume=${bgMusicVolume}[m];[v][m]amix=inputs=2:duration=first:dropout_transition=2[a]" ` +
          `-map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -shortest "${outputPath}"`,
        { stdio: 'pipe' }
      );
    } else if (voiceoverPath) {
      execSync(
        `ffmpeg -y -i "${videoPath}" -i "${voiceoverPath}" -c:v copy -c:a aac -b:a 192k -shortest "${outputPath}"`,
        { stdio: 'pipe' }
      );
    } else if (bgMusicPath) {
      execSync(
        `ffmpeg -y -i "${videoPath}" -stream_loop -1 -i "${bgMusicPath}" -c:v copy -c:a aac -b:a 192k -shortest "${outputPath}"`,
        { stdio: 'pipe' }
      );
    } else {
      execSync(`ffmpeg -y -i "${videoPath}" -c copy "${outputPath}"`, { stdio: 'pipe' });
    }
  } catch (err) {
    console.warn('FFmpeg mux fallback:', err.message);
    execSync(`ffmpeg -y -i "${videoPath}" -c copy "${outputPath}"`, { stdio: 'pipe' });
  }
}

function updateJob(jobId, patch) {
  const job = jobs.get(jobId);
  if (!job) return;
  Object.assign(job, patch);
  const payload = `data: ${JSON.stringify({
    status: job.status,
    stage: job.stage,
    message: job.message,
    progress: job.progress,
    video: job.video || null,
    error: job.error || null,
  })}\n\n`;
  for (const res of job.clients) {
    res.write(payload);
    if (job.status === 'done' || job.status === 'error') {
      res.end();
    }
  }
  if (job.status === 'done' || job.status === 'error') {
    job.clients.clear();
  }
}

/**
 * Main Job Execution Runner
 */
async function runVideoJob(jobId, body) {
  const {
    mode = 'prompt',
    templateStyle = 'motion-graphics',
    aspectRatio,
    includeAiVisuals = true,
    apiKey,
    prompt = '',
    durationSeconds = 15,
    quality = 'fast', // 'fast' | 'high'
    // Reviewed / Refined options from user
    reviewedPlan,
    voice = 'Charon',
    voiceStyle = 'storytelling and narrative',
    uploadedAudioPath,
    selectedTrackId,
    bgMusicVolume = 0.22,
    // Longform options
    targetDurationMinutes = 5,
  } = body;

  try {
    const resolvedStyle = reviewedPlan?.templateStyle || (templateStyle === 'story-mode' ? 'story-mode' : 'motion-graphics');
    const resolvedRatio = reviewedPlan?.aspectRatio || aspectRatio || (resolvedStyle === 'story-mode' ? '9:16' : '16:9');
    const isLongform = mode === 'longform' || Number(targetDurationMinutes) > 2;
    const cpuCount = IS_CLOUD_LOW_MEM ? 1 : Math.max(2, Math.min(4, os.cpus().length));

    updateJob(jobId, {
      status: 'running',
      stage: 'planning',
      message: 'AI Director: Reading prompt & understanding creative vision...',
      progress: 6,
    });

    // 1. Understand prompt & extract pure voiceover script (NO instructions spoken!)
    let plan = reviewedPlan;
    if (!plan || !plan.voiceoverScript) {
      plan = await directVideoPrompt({
        apiKey: apiKey.trim(),
        prompt: prompt.trim(),
        durationSeconds: Number(durationSeconds) || 15,
        isLongform,
        targetDurationMinutes: Number(targetDurationMinutes) || 5,
        templateStyle: resolvedStyle,
        aspectRatio: resolvedRatio,
      });
    }

    const chosenVoice = voice || plan.suggestedVoice || 'Charon';
    const chosenStyle = voiceStyle || plan.suggestedTone || 'storytelling and narrative';

    // Generate AI images & consistent characters when enabled
    if (includeAiVisuals !== false) {
      updateJob(jobId, {
        stage: 'artwork',
        message: resolvedStyle === 'story-mode'
          ? 'Generating consistent 3D Story Mode scenes & characters...'
          : 'Generating bespoke editorial images & characters...',
        progress: 12,
      });
      await populatePlanMediaAssets({
        apiKey: apiKey.trim(),
        plan,
        outputDir: join(GENERATED_DIR, jobId),
        baseUrl: `http://127.0.0.1:${PORT}/generated/${jobId}`,
        aspectRatio: resolvedRatio,
        templateStyle: resolvedStyle,
        onProgress: ({ completed, total, message }) => {
          updateJob(jobId, {
            stage: 'artwork',
            message: message || `Generating visuals (${completed}/${total})...`,
            progress: Math.min(24, 12 + Math.round((completed / Math.max(1, total)) * 12)),
          });
        },
      });
    }

    // Fast bundle check (already pre-warmed, takes 0ms)
    const serveUrl = await getBundleLocation((bundlePct) => {
      const normalized = bundlePct > 1 ? bundlePct / 100 : bundlePct;
      updateJob(jobId, {
        stage: 'bundling',
        message: `Preparing render engine... ${Math.round(normalized * 100)}%`,
        progress: Math.min(20, 10 + Math.round(normalized * 10)),
      });
    });

    // ==========================================
    // MULTI-CHAPTER / LONG-FORM YOUTUBE FLOW
    // ==========================================
    if (isLongform && plan.chapters && plan.chapters.length > 1) {
      const chapters = plan.chapters;
      const totalChapters = chapters.length;
      const chapterVideos = [];

      for (let i = 0; i < totalChapters; i++) {
        const chapter = chapters[i];
        const chapterNum = i + 1;
        const baseProgress = 15 + Math.round((i / totalChapters) * 75);

        updateJob(jobId, {
          stage: `chapter-${chapterNum}`,
          message: `Chapter ${chapterNum}/${totalChapters}: "${chapter.title}" — Synthesizing voice actor...`,
          progress: baseProgress,
        });

        const voiceoverFilename = `tts-${jobId}-ch${chapterNum}.wav`;
        const voiceoverPath = join(AUDIO_OUTPUT_DIR, voiceoverFilename);
        let finalVoiceoverPath = null;

        try {
          await generateVoiceover({
            apiKey: apiKey.trim(),
            text: chapter.narration,
            voice: chosenVoice,
            style: chosenStyle,
            outputPath: voiceoverPath,
          });
          finalVoiceoverPath = voiceoverPath;
        } catch (ttsErr) {
          console.warn(`TTS for chapter ${chapterNum} error:`, ttsErr.message);
        }

        const chapterDuration = finalVoiceoverPath
          ? Math.max(8, getAudioDuration(finalVoiceoverPath))
          : Math.max(10, Math.ceil((chapter.narration.split(/\s+/).length / 150) * 60));

        const chapterProps = {
          aspectRatio: resolvedRatio,
          templateStyle: resolvedStyle,
          durationSeconds: chapterDuration,
          subtitles: chapter.narration,
          globalStyle: plan.globalStyle || { primaryColor: '#ef233c' },
          colorPalette: plan.colorPalette,
          scenes: chapter.scenes || [
            {
              layout: chapter.layout || (i % 2 === 0 ? 'centered' : 'orbital-stage'),
              transition: chapter.transition || { type: 'curtain-wipe-left', color: '#ef233c', durationFrames: 14 },
              canvas: chapter.canvas || {
                mode: i % 2 === 0 ? 'vibrant' : 'light',
                background: i % 2 === 0 ? 'linear-gradient(135deg, #f43f5e 0%, #be123c 100%)' : '#ffffff',
                textColor: i % 2 === 0 ? '#ffffff' : '#0f172a',
                accentColor: plan.globalStyle?.primaryColor || '#ef233c',
              },
              decorations: chapter.decorations || { cameraMotion: 'push' },
              elements: chapter.elements || [
                {
                  type: 'kinetic-contrast',
                  kicker: `Part ${chapterNum}`,
                  kickerPosition: 'top',
                  content: chapter.title,
                },
              ],
            },
          ],
        };

        const composition = await selectComposition({
          serveUrl,
          id: 'FreeformCanvas',
          inputProps: chapterProps,
          ...(RENDER_CHROMIUM_OPTIONS ? { chromiumOptions: RENDER_CHROMIUM_OPTIONS } : {}),
        });

        const rawChapterLocation = join(OUTPUT_DIR, `raw-${jobId}-ch${chapterNum}.mp4`);
        const finalChapterLocation = join(OUTPUT_DIR, `ch-${jobId}-ch${chapterNum}.mp4`);

        updateJob(jobId, {
          stage: `render-ch-${chapterNum}`,
          message: `Chapter ${chapterNum}/${totalChapters}: Rendering visuals (${chapterDuration}s)...`,
          progress: baseProgress + 4,
        });

        await renderMedia({
          composition,
          serveUrl,
          codec: 'h264',
          imageFormat: 'jpeg',
          jpegQuality: 80,
          concurrency: cpuCount,
          scale: quality === 'fast' ? (IS_CLOUD_LOW_MEM ? 0.67 : 0.75) : 1,
          outputLocation: rawChapterLocation,
          inputProps: chapterProps,
          ...(RENDER_CHROMIUM_OPTIONS ? { chromiumOptions: RENDER_CHROMIUM_OPTIONS } : {}),
        });

        let chapterBgAudio = uploadedAudioPath || null;
        if (!chapterBgAudio) {
          const matched = matchAudioTrack(prompt, plan.soundDesign);
          chapterBgAudio = matched.filePath;
        }

        muxVideoWithAudio({
          videoPath: rawChapterLocation,
          voiceoverPath: finalVoiceoverPath,
          bgMusicPath: chapterBgAudio,
          outputPath: finalChapterLocation,
          bgMusicVolume: Number(bgMusicVolume) || 0.2,
        });

        chapterVideos.push(finalChapterLocation);
      }

      updateJob(jobId, {
        stage: 'concatenating',
        message: `Stitching all ${totalChapters} chapters into full-length YouTube video...`,
        progress: 94,
      });

      const finalId = randomUUID();
      const finalFilename = `longform-${finalId}.mp4`;
      const finalOutputLocation = join(OUTPUT_DIR, finalFilename);

      const concatListContent = chapterVideos.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n');
      const concatListPath = join(OUTPUT_DIR, `concat-${jobId}.txt`);
      await writeFile(concatListPath, concatListContent, 'utf-8');

      execSync(`ffmpeg -y -f concat -safe 0 -i "${concatListPath}" -c copy "${finalOutputLocation}"`, {
        stdio: 'pipe',
      });

      const totalDuration = getAudioDuration(finalOutputLocation);

      const videoRecord = {
        id: finalId,
        filename: finalFilename,
        url: `/videos/${finalFilename}`,
        createdAt: new Date().toISOString(),
        durationSeconds: totalDuration,
        title: plan.title || 'YouTube Documentary',
        prompt,
        voiceoverScript: plan.voiceoverScript,
        voice: chosenVoice,
        voiceStyle: chosenStyle,
        uploadedAudioPath: uploadedAudioPath || null,
        plan,
        totalChapters,
        templateStyle: resolvedStyle,
        aspectRatio: resolvedRatio,
        mode: 'longform',
      };

      await saveToManifest(videoRecord);

      updateJob(jobId, {
        status: 'done',
        stage: 'done',
        message: `Rendered ${Math.floor(totalDuration / 60)}m ${totalDuration % 60}s full-length video!`,
        progress: 100,
        video: videoRecord,
      });
      return;
    }

    // ==========================================
    // UNIFIED SMART DIRECTED VIDEO FLOW
    // ==========================================
    updateJob(jobId, {
      stage: 'tts',
      message: `Voice Actor (${chosenVoice}): Synthesizing narration...`,
      progress: 20,
    });

    const voiceoverFilename = `voiceover-${jobId}.wav`;
    const voiceoverPath = join(AUDIO_OUTPUT_DIR, voiceoverFilename);
    let finalVoiceoverPath = null;

    try {
      await generateVoiceover({
        apiKey: apiKey.trim(),
        text: plan.voiceoverScript,
        voice: chosenVoice,
        style: chosenStyle,
        outputPath: voiceoverPath,
      });
      finalVoiceoverPath = voiceoverPath;
    } catch (ttsErr) {
      console.warn('Voiceover generation note:', ttsErr.message);
    }

    // Actual duration is governed by voiceover length
    const calculatedDuration = finalVoiceoverPath
      ? Math.max(6, getAudioDuration(finalVoiceoverPath))
      : Number(durationSeconds) || 15;

    updateJob(jobId, {
      stage: 'composing',
      message: 'Composing bespoke visual motion scenes...',
      progress: 35,
    });

    const finalCanvasProps = {
      aspectRatio: resolvedRatio,
      templateStyle: resolvedStyle,
      durationSeconds: calculatedDuration,
      subtitles: plan.subtitles || plan.voiceoverScript,
      globalStyle: plan.globalStyle || { primaryColor: '#ef233c' },
      colorPalette: plan.colorPalette,
      scenes: plan.scenes && plan.scenes.length > 0 ? plan.scenes : [
        {
          durationRatio: 1,
          layout: 'centered',
          canvas: { mode: 'vibrant', background: 'linear-gradient(135deg, #f43f5e 0%, #dc2626 100%)', textColor: '#ffffff', accentColor: '#fde047' },
          elements: [
            { type: 'word-cascade', content: plan.title },
          ],
        },
      ],
    };

    const composition = await selectComposition({
      serveUrl,
      id: 'FreeformCanvas',
      inputProps: finalCanvasProps,
      ...(RENDER_CHROMIUM_OPTIONS ? { chromiumOptions: RENDER_CHROMIUM_OPTIONS } : {}),
    });

    const id = randomUUID();
    const rawFilename = `${id}-raw.mp4`;
    const finalFilename = `${id}.mp4`;
    const rawOutputLocation = join(OUTPUT_DIR, rawFilename);
    const finalOutputLocation = join(OUTPUT_DIR, finalFilename);

    let lastSent = 0;
    await renderMedia({
      composition,
      serveUrl,
      codec: 'h264',
      imageFormat: 'jpeg',
      jpegQuality: 80,
      concurrency: cpuCount,
      scale: quality === 'fast' ? (IS_CLOUD_LOW_MEM ? 0.67 : 0.75) : 1,
      outputLocation: rawOutputLocation,
      inputProps: finalCanvasProps,
      ...(RENDER_CHROMIUM_OPTIONS ? { chromiumOptions: RENDER_CHROMIUM_OPTIONS } : {}),
      onProgress: ({ progress, renderedFrames }) => {
        const now = Date.now();
        if (now - lastSent < 200 && progress < 1) return;
        lastSent = now;
        const pct = 38 + Math.round(progress * 52);
        updateJob(jobId, {
          stage: 'rendering',
          message: `Rendering frames (${renderedFrames}/${composition.durationInFrames}) · ${Math.round(progress * 100)}%`,
          progress: pct,
        });
      },
    });

    updateJob(jobId, {
      stage: 'audio-mux',
      message: 'Muxing speech track + background music with ducking...',
      progress: 92,
    });

    let finalBgMusicPath = uploadedAudioPath || null;
    let matchedTrackInfo = null;

    if (!finalBgMusicPath) {
      if (selectedTrackId) {
        const found = CURATED_TRACKS.find((t) => t.id === selectedTrackId);
        if (found) {
          const tPath = join(VIDEO_DIR, 'public', 'audio', 'library', found.filename);
          finalBgMusicPath = tPath;
          matchedTrackInfo = found;
        }
      }
      if (!finalBgMusicPath && plan.soundDesign?.matchedTrack?.filePath) {
        finalBgMusicPath = plan.soundDesign.matchedTrack.filePath;
        matchedTrackInfo = plan.soundDesign.matchedTrack;
      }
      if (!finalBgMusicPath) {
        const matched = matchAudioTrack(prompt, plan.soundDesign);
        finalBgMusicPath = matched.filePath;
        matchedTrackInfo = matched;
      }
    }

    muxVideoWithAudio({
      videoPath: rawOutputLocation,
      voiceoverPath: finalVoiceoverPath,
      bgMusicPath: finalBgMusicPath,
      outputPath: finalOutputLocation,
      bgMusicVolume: Number(bgMusicVolume) || 0.22,
    });
    unlink(rawOutputLocation).catch(() => {});

    const videoRecord = {
      id,
      filename: finalFilename,
      url: `/videos/${finalFilename}`,
      createdAt: new Date().toISOString(),
      durationSeconds: calculatedDuration,
      width: composition.width,
      height: composition.height,
      title: plan.title,
      prompt,
      voiceoverScript: plan.voiceoverScript,
      voice: chosenVoice,
      voiceStyle: chosenStyle,
      uploadedAudioPath: uploadedAudioPath || null,
      matchedTrack: matchedTrackInfo || plan.soundDesign?.matchedTrack || null,
      plan,
      templateStyle: resolvedStyle,
      aspectRatio: resolvedRatio,
      mode: 'prompt',
    };

    await saveToManifest(videoRecord);

    updateJob(jobId, {
      status: 'done',
      stage: 'done',
      message: `Rendered ${calculatedDuration}s professional video!`,
      progress: 100,
      video: videoRecord,
    });
  } catch (err) {
    console.error('❌ Video generation error:', err);
    updateJob(jobId, {
      status: 'error',
      stage: 'error',
      message: err.message || 'Failed to generate video',
      error: err.stack || err.message || 'Failed to generate video',
    });
  }
}

// ==========================================
// API ROUTES
// ==========================================

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'remotion-video-dashboard' });
});

app.get('/api/audio-tracks', (req, res) => {
  res.json({ tracks: CURATED_TRACKS });
});

app.get('/api/voices', (req, res) => {
  res.json({ voices: VOICES, styles: VOICE_STYLES });
});

/**
 * Intelligent prompt analysis: extracts clean speech, titles, and scene structure
 */
app.post('/api/direct-prompt', async (req, res) => {
  try {
    const { apiKey, prompt, durationSeconds, isLongform, targetDurationMinutes, templateStyle, aspectRatio } = req.body || {};
    if (!apiKey?.trim()) {
      return res.status(400).json({ error: 'Gemini API key is required' });
    }
    if (!prompt?.trim()) {
      return res.status(400).json({ error: 'Please describe your video idea.' });
    }

    const plan = await directVideoPrompt({
      apiKey: apiKey.trim(),
      prompt: prompt.trim(),
      durationSeconds: Number(durationSeconds) || 15,
      isLongform: Boolean(isLongform),
      targetDurationMinutes: Number(targetDurationMinutes) || 5,
      templateStyle: templateStyle === 'story-mode' ? 'story-mode' : 'motion-graphics',
      aspectRatio: aspectRatio || (templateStyle === 'story-mode' ? '9:16' : '16:9'),
    });

    res.json({ success: true, plan });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to analyze prompt' });
  }
});

/**
 * Audio file upload (e.g. Nasty C song, custom beat)
 */
app.post('/api/upload-audio', uploadAudio.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file provided' });
    }
    const duration = getAudioDuration(req.file.path);
    res.json({
      success: true,
      filename: req.file.filename,
      originalName: req.file.originalname,
      path: req.file.path,
      url: `/uploads/${req.file.filename}`,
      durationSeconds: duration,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to process audio file' });
  }
});

/**
 * Random Video upload for editing / remixing
 */
app.post('/api/upload-video', uploadVideo.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No video file provided' });
    }
    const meta = getVideoMetadata(req.file.path);
    res.json({
      success: true,
      filename: req.file.filename,
      originalName: req.file.originalname,
      path: req.file.path,
      url: `/uploads/${req.file.filename}`,
      ...meta,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to process video file' });
  }
});

/**
 * Video Remix / Editor: Takes an uploaded or existing video and edits it:
 * - Trims video
 * - Overlays new voiceover
 * - Overlays / replaces background music (e.g. Nasty C song)
 * - Adds subtitle / title text
 */
app.post('/api/edit-video', async (req, res) => {
  try {
    const {
      videoPath,
      voiceoverText,
      voice = 'Charon',
      voiceStyle = 'storytelling and narrative',
      bgMusicPath,
      bgMusicVolume = 0.22,
      startSec = 0,
      durationSec,
      title,
      apiKey,
    } = req.body || {};

    if (!videoPath) {
      return res.status(400).json({ error: 'No video provided to edit' });
    }

    const id = randomUUID();
    let finalVoiceoverPath = null;

    // 1. Generate Voiceover if requested
    if (voiceoverText && apiKey) {
      const voiceoverFilename = `edit-voice-${id}.wav`;
      const voPath = join(AUDIO_OUTPUT_DIR, voiceoverFilename);
      await generateVoiceover({
        apiKey: apiKey.trim(),
        text: voiceoverText,
        voice,
        style: voiceStyle,
        outputPath: voPath,
      });
      finalVoiceoverPath = voPath;
    }

    // Determine duration
    const meta = getVideoMetadata(videoPath);
    const cutDuration = Number(durationSec) || (finalVoiceoverPath ? getAudioDuration(finalVoiceoverPath) : meta.durationSeconds);
    const cutStart = Number(startSec) || 0;

    const editedFilename = `edited-${id}.mp4`;
    const finalOutputLocation = join(OUTPUT_DIR, editedFilename);
    const tempCutLocation = join(OUTPUT_DIR, `temp-cut-${id}.mp4`);

    // 2. Cut/Trim Video
    execSync(
      `ffmpeg -y -ss ${cutStart} -i "${videoPath}" -t ${cutDuration} -c:v libx264 -preset veryfast -crf 22 -an "${tempCutLocation}"`,
      { stdio: 'pipe' }
    );

    // 3. Mux Voiceover + Music
    muxVideoWithAudio({
      videoPath: tempCutLocation,
      voiceoverPath: finalVoiceoverPath,
      bgMusicPath: bgMusicPath || null,
      outputPath: finalOutputLocation,
      bgMusicVolume: Number(bgMusicVolume) || 0.22,
    });

    const videoRecord = {
      id,
      filename: editedFilename,
      url: `/videos/${editedFilename}`,
      createdAt: new Date().toISOString(),
      durationSeconds: cutDuration,
      width: meta.width,
      height: meta.height,
      title: title || `Edited: ${meta.width}x${meta.height}`,
      voiceoverScript: voiceoverText || '',
      voice,
      mode: 'edited',
    };

    await saveToManifest(videoRecord);
    res.json({ success: true, video: videoRecord });
  } catch (err) {
    console.error('Video edit error:', err);
    res.status(500).json({ error: err.message || 'Failed to edit video' });
  }
});

app.post('/api/verify-key', async (req, res) => {
  try {
    const { apiKey } = req.body || {};
    if (!apiKey || !apiKey.trim()) {
      return res.status(400).json({ valid: false, error: 'Please paste an API key first.' });
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?pageSize=5&key=${encodeURIComponent(apiKey.trim())}`,
      { signal: AbortSignal.timeout(8000) }
    );

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const msg = data?.error?.message || `HTTP ${response.status} from Gemini API`;
      return res.status(401).json({ valid: false, error: msg });
    }

    res.json({ valid: true, model: GEMINI_MODEL });
  } catch (err) {
    const message =
      err?.name === 'TimeoutError'
        ? 'Timed out after 8s trying to reach Google Gemini API.'
        : err?.message || 'API key verification failed.';
    res.status(502).json({ valid: false, error: message });
  }
});

app.get('/api/videos', async (req, res) => {
  const videos = await readManifest();
  res.json({ videos });
});

app.post('/api/generate-video', (req, res) => {
  const { apiKey, prompt } = req.body || {};

  if (!apiKey || !apiKey.trim()) {
    return res.status(400).json({ error: 'Please enter and verify your Gemini API key first.' });
  }
  if (!prompt || prompt.trim().length < 3) {
    return res.status(400).json({ error: 'Please describe the video or prompt.' });
  }

  const jobId = randomUUID();
  jobs.set(jobId, {
    id: jobId,
    status: 'queued',
    stage: 'queued',
    message: 'Starting production job...',
    progress: 2,
    video: null,
    error: null,
    clients: new Set(),
  });

  runVideoJob(jobId, req.body);
  res.json({ jobId });
});

app.get('/api/jobs/:id/stream', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) {
    return res.status(404).json({ error: 'Job not found' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(
    `data: ${JSON.stringify({
      status: job.status,
      stage: job.stage,
      message: job.message,
      progress: job.progress,
      video: job.video || null,
      error: job.error || null,
    })}\n\n`
  );

  if (job.status === 'done' || job.status === 'error') {
    return res.end();
  }

  job.clients.add(res);
  req.on('close', () => {
    job.clients.delete(res);
  });
});

ensureAudioLibrary();

app.listen(PORT, () => {
  console.log(`🎬 Remotion Video Dashboard API running on http://localhost:${PORT}`);
  // Pre-warm the Remotion bundle in the background for instant rendering
  if (fs.existsSync(join(PREBUILT_BUNDLE_DIR, 'index.html'))) {
    console.log('⚡ Using pre-built Remotion bundle (zero startup memory spike)!');
  } else if (!IS_CLOUD_LOW_MEM) {
    getBundleLocation()
      .then(() => console.log('⚡ Remotion bundle pre-warmed & ready for instant rendering!'))
      .catch((err) => console.warn('Bundle pre-warm note:', err.message));
  } else {
    console.log('☁️ Cloud low-memory mode active: Remotion bundle will load on demand.');
  }
});
