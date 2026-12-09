import express from 'express';
import cors from 'cors';
import multer from 'multer';
import os from 'os';
import { mkdir, readFile, writeFile, rename, unlink } from 'fs/promises';
import { join, dirname, extname } from 'path';
import { randomUUID } from 'crypto';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { execSync } from 'child_process';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { synthesizeCustomAudio } from './soundGenerator.js';
import { ensureAudioLibrary, matchAudioTrack, CURATED_TRACKS } from './audioLibrary.js';
import { VOICES, VOICE_STYLES, generateVoiceover, generateCloudflareVoiceover, generateHybridVoiceover, generateMultiSpeakerVoiceover } from './ttsEngine.js';
import { generateScript, parseNarrationTurns } from './scriptGenerator.js';
import { directVideoPrompt, ensureSceneImagePrompts } from './aiDirector.js';
import { populatePlanMediaAssets } from './imageGenerator.js';
import { getUnresolvedStorySceneNumbers, alignNarrationToScenes, prepareStoryPlan } from './storyMode.js';
import { createLocalPenExplainer, synchronizePenNarration } from './remotionExplainers.js';
import { resolveRenderScale } from './renderScale.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const VIDEO_DIR = fs.existsSync(join(__dirname, 'video')) ? join(__dirname, 'video') : join(__dirname, '..', 'video');
const REMOTION_ENTRY = join(VIDEO_DIR, 'src', 'index.ts');
const OUTPUT_DIR = join(__dirname, 'output');
const UPLOADS_DIR = join(OUTPUT_DIR, 'uploads');
const GENERATED_DIR = join(OUTPUT_DIR, 'generated');
const JOB_STATE_DIR = join(OUTPUT_DIR, '.job-state');
const MANIFEST_FILE = join(OUTPUT_DIR, 'videos.json');
const AUDIO_OUTPUT_DIR = join(VIDEO_DIR, 'public', 'audio');
const PORT = Number(process.env.PORT || process.env.DASHBOARD_PORT || 3002);
const GEMINI_MODEL = 'gemini-3.5-flash';

// Ensure directories exist
await mkdir(OUTPUT_DIR, { recursive: true });
await mkdir(UPLOADS_DIR, { recursive: true });
await mkdir(GENERATED_DIR, { recursive: true });
await mkdir(JOB_STATE_DIR, { recursive: true });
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
const pendingJobStateWrites = new Map();
const JOB_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getJobStatePath(jobId) {
  if (!JOB_ID_PATTERN.test(jobId)) return null;
  return join(JOB_STATE_DIR, `${jobId}.json`);
}

function removeApiKey(body = {}) {
  const { apiKey, openaiApiKey, cloudflareApiToken, providerMode, ...safeBody } = body;
  return safeBody;
}

async function writePersistedJobState(jobId) {
  const job = jobs.get(jobId);
  const statePath = getJobStatePath(jobId);
  if (!job?.resumeSupported || !statePath) return;

  const state = {
    id: job.id,
    body: removeApiKey(job.body),
    checkpoint: job.checkpoint || {},
    status: job.status,
    stage: job.stage,
    message: job.status === 'error'
      ? 'Story Mode job stopped. Continue from its last saved checkpoint.'
      : job.message,
    progress: job.progress,
    error: null,
    createdAt: job.createdAt,
    updatedAt: new Date().toISOString(),
    resumeSupported: true,
  };
  const tempPath = `${statePath}.${randomUUID()}.tmp`;
  await writeFile(tempPath, JSON.stringify(state, null, 2), 'utf-8');
  await rename(tempPath, statePath);
}

function persistJobState(jobId) {
  const previousWrite = pendingJobStateWrites.get(jobId) || Promise.resolve();
  const write = previousWrite
    .catch(() => {})
    .then(() => writePersistedJobState(jobId));
  pendingJobStateWrites.set(jobId, write);
  return write.finally(() => {
    if (pendingJobStateWrites.get(jobId) === write) {
      pendingJobStateWrites.delete(jobId);
    }
  });
}

async function readPersistedJob(jobId) {
  const statePath = getJobStatePath(jobId);
  if (!statePath) return null;
  try {
    return JSON.parse(await readFile(statePath, 'utf-8'));
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

async function checkpointJob(jobId, patch) {
  const job = jobs.get(jobId);
  if (!job?.resumeSupported) return;
  job.checkpoint = { ...(job.checkpoint || {}), ...patch };
  await persistJobState(jobId);
}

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
async function runVideoJob(jobId, body, savedCheckpoint = null) {
  const job = jobs.get(jobId);
  if (job) job.running = true;
  const checkpoint = savedCheckpoint || job?.checkpoint || {};
  const {
    mode = 'prompt',
    templateStyle = 'motion-graphics',
    aspectRatio,
    includeAiVisuals = true,
    apiKey,
    imageProvider = 'gemini',
    voiceoverProvider = 'gemini',
    hybridGeminiImageCount = 2,
    cloudflareAccountId,
    cloudflareApiToken,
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
    const geminiApiKey = typeof apiKey === 'string' ? apiKey.trim() : '';
    const cloudflareId = typeof cloudflareAccountId === 'string' ? cloudflareAccountId.trim() : '';
    const cloudflareToken = typeof cloudflareApiToken === 'string' ? cloudflareApiToken.trim() : '';
    const generateNarration = async (text, baseOutputNoExt, voice, style) => {
      const wavPath = `${baseOutputNoExt}.wav`;
      const mp3Path = `${baseOutputNoExt}.mp3`;
      if (voiceoverProvider === 'cloudflare') {
        await generateCloudflareVoiceover({
          accountId: cloudflareId,
          apiToken: cloudflareToken,
          text,
          voice,
          outputPath: mp3Path,
        });
        return { outputPath: mp3Path, provider: 'cloudflare', fallbackUsed: false };
      }
      if (voiceoverProvider === 'hybrid') {
        return generateHybridVoiceover({
          apiKey: geminiApiKey,
          accountId: cloudflareId,
          apiToken: cloudflareToken,
          text,
          voice,
          style,
          wavOutputPath: wavPath,
          mp3OutputPath: mp3Path,
        });
      }
      await generateVoiceover({ apiKey: geminiApiKey, text, voice, style, outputPath: wavPath });
      return { outputPath: wavPath, provider: 'gemini', fallbackUsed: false };
    };
    const resolvedStyle = reviewedPlan?.templateStyle || (templateStyle === 'story-mode' ? 'story-mode' : 'motion-graphics');
    const resolvedRatio = reviewedPlan?.aspectRatio || aspectRatio || (resolvedStyle === 'story-mode' ? '9:16' : '16:9');
    const isLongform = mode === 'longform';
    const cpuCount = IS_CLOUD_LOW_MEM ? 1 : Math.max(2, Math.min(4, os.cpus().length));

    if (resolvedStyle === 'story-mode' && includeAiVisuals === false) {
      throw new Error('Story Mode requires generated scene media. Turn on “Generate Mixed Story Media” and try again.');
    }

    let plan = checkpoint.plan || reviewedPlan;
    if (!plan) {
      plan = createLocalPenExplainer(prompt, {
        templateStyle: resolvedStyle,
        aspectRatio: resolvedRatio,
        durationSeconds: Number(durationSeconds) || 15,
        isLongform,
      });
    }

    updateJob(jobId, {
      status: 'running',
      stage: checkpoint.phase || 'planning',
      message: checkpoint.plan
        ? 'Resuming from the saved story plan and completed assets...'
        : plan?.visualEngine === 'remotion-local'
          ? 'Preparing a local Remotion pen explainer...'
        : 'AI Director: Reading prompt & understanding creative vision...',
      progress: checkpoint.plan ? 12 : 6,
    });

    // 1. Understand prompt & extract pure voiceover script (NO instructions spoken!)
    if (!plan || !plan.voiceoverScript) {
      if (imageProvider === 'gemini' && !geminiApiKey) {
        throw new Error('This topic needs AI planning. Enter a Gemini API key or switch AI Provider to Cloudflare/Hybrid.');
      }
      if (imageProvider === 'cloudflare' && (!cloudflareId || !cloudflareToken)) {
        throw new Error('Enter your Cloudflare Account ID and API token to plan this video with Workers AI.');
      }
      if (imageProvider === 'hybrid' && !geminiApiKey && (!cloudflareId || !cloudflareToken)) {
        throw new Error('Enter your Gemini API key and/or Cloudflare credentials for Hybrid mode.');
      }
      plan = await directVideoPrompt({
        apiKey: geminiApiKey,
        cloudflareAccountId: cloudflareId,
        cloudflareApiToken: cloudflareToken,
        planningProvider: imageProvider,
        prompt: prompt.trim(),
        durationSeconds: Number(durationSeconds) || 15,
        isLongform,
        targetDurationMinutes: Number(targetDurationMinutes) || 5,
        templateStyle: resolvedStyle,
        aspectRatio: resolvedRatio,
      });
    }
    const isLocalRemotion = plan.visualEngine === 'remotion-local' && plan.localExplainerType === 'pen';
    if (isLocalRemotion) {
      plan = synchronizePenNarration(plan);
    }
    if (!isLocalRemotion) {
      if (plan.voiceoverScript && Array.isArray(plan.scenes) && plan.scenes.length > 0) {
        plan.scenes = alignNarrationToScenes(plan.scenes, plan.voiceoverScript);
      }
      plan = ensureSceneImagePrompts(plan, prompt);
    }
    if (resolvedStyle === 'story-mode') {
      plan.voiceoverScript = plan.voiceoverScript || plan.subtitles || '';
      plan.subtitles = plan.voiceoverScript;
      plan = prepareStoryPlan(plan);
      if (!Array.isArray(plan.scenes) || plan.scenes.length === 0) {
        throw new Error('Story Mode did not produce any scenes to generate.');
      }
    }
    await checkpointJob(jobId, { phase: 'media', plan });

    const chosenVoice = voice || plan.suggestedVoice || 'Charon';
    const chosenStyle = voiceStyle || plan.suggestedTone || 'storytelling and narrative';

    const motionGraphicsHasVectorScenes =
      resolvedStyle === 'motion-graphics' &&
      !isLongform &&
      Array.isArray(plan.scenes) &&
      plan.scenes.length > 0 &&
      plan.scenes.every((s) => Array.isArray(s?.elements) && s.elements.length > 0 && !s?.imagePrompt);

    const motionGraphicsNeedsImages =
      resolvedStyle === 'motion-graphics' &&
      Array.isArray(plan.scenes) &&
      plan.scenes.some((s) => typeof s?.imagePrompt === 'string' && s.imagePrompt.trim().length > 0);

    if (isLocalRemotion) {
      updateJob(jobId, {
        stage: 'artwork',
        message: 'Building the pen, exploded parts, and labels in one Remotion visual system...',
        progress: 18,
      });
      await checkpointJob(jobId, { phase: 'voiceover', plan });
    } else if (resolvedStyle === 'motion-graphics' && !motionGraphicsNeedsImages && (includeAiVisuals === false || motionGraphicsHasVectorScenes)) {
      updateJob(jobId, {
        stage: 'artwork',
        message: 'Rendering crisp Apple-style vector geometry, UI cards & kinetic typography scenes...',
        progress: 20,
      });
      await checkpointJob(jobId, { phase: 'voiceover', plan });
    } else if (includeAiVisuals !== false) {
      updateJob(jobId, {
        stage: 'artwork',
        message: resolvedStyle === 'story-mode'
          ? imageProvider === 'hybrid'
            ? 'Hybrid Story Mode: Gemini (1–2 key visuals) + Cloudflare FLUX (remaining scenes)...'
            : 'Building story beats and their selected image, video & animation media...'
          : resolvedStyle === 'motion-graphics' && !isLongform
            ? imageProvider === 'hybrid'
              ? `Hybrid Motion Graphics: Gemini (up to ${hybridGeminiImageCount} key images) + Cloudflare FLUX (remaining scenes)...`
              : imageProvider === 'cloudflare'
                ? 'Generating one Cloudflare FLUX image for each planned scene...'
                : 'Generating up to 3 realistic Gemini key images for Remotion to animate...'
            : 'Generating the scene-specific visuals from your image prompts...',
        progress: 12,
      });
      const { stats: mediaStats } = await populatePlanMediaAssets({
        apiKey: geminiApiKey,
        plan,
        outputDir: join(GENERATED_DIR, jobId),
        baseUrl: `http://127.0.0.1:${PORT}/generated/${jobId}`,
        aspectRatio: resolvedRatio,
        maxSceneImages: resolvedStyle === 'motion-graphics' && !isLongform
          ? (imageProvider === 'cloudflare' || imageProvider === 'hybrid')
            ? Math.min(6, plan.scenes.length)
            : 3
          : undefined,
        imageProvider,
        hybridGeminiImageCount,
        storyRenderMode: isLongform || imageProvider === 'cloudflare' || (imageProvider === 'hybrid' && !geminiApiKey)
          ? 'storyboard-images'
          : 'animated-video',
        cloudflareAccountId,
        cloudflareApiToken,
        durationSeconds: isLongform
          ? Number(targetDurationMinutes) * 60
          : Number(durationSeconds) || 15,
        templateStyle: resolvedStyle,
        onAssetComplete: () => checkpointJob(jobId, { phase: 'media', plan }),
        onProgress: ({ completed, total, message }) => {
          updateJob(jobId, {
            stage: 'artwork',
            message: message || `Generating visuals (${completed}/${total})...`,
            progress: Math.min(24, 12 + Math.round((completed / Math.max(1, total)) * 12)),
          });
        },
      });
      if (mediaStats.errors.length > 0) {
        updateJob(jobId, {
          stage: 'artwork',
          message: `Some media requests hit limits${mediaStats.imagesGenerated > 0 ? ` (${mediaStats.geminiImagesGenerated} Gemini + ${mediaStats.cloudflareImagesGenerated} Cloudflare succeeded)` : ''}${mediaStats.reusedSceneImages > 0 ? `; reused visuals in ${mediaStats.reusedSceneImages} scene(s)` : ''}. ${mediaStats.errors[0].slice(0, 180)}`,
          progress: 24,
        });
      } else if (imageProvider === 'hybrid') {
        updateJob(jobId, {
          stage: 'artwork',
          message: `Hybrid visuals ready: ${mediaStats.geminiImagesGenerated} Gemini + ${mediaStats.cloudflareImagesGenerated} Cloudflare FLUX image(s).`,
          progress: 24,
        });
      } else if (mediaStats.reusedSceneImages > 0) {
        updateJob(jobId, {
          stage: 'artwork',
          message: `Using ${mediaStats.imagesGenerated} scene-specific image(s); reused visuals in ${mediaStats.reusedSceneImages} additional scene(s).`,
          progress: 24,
        });
      }
      if (resolvedStyle === 'motion-graphics' && !isLongform && !isLocalRemotion) {
        const scenesWithoutImages = plan.scenes
          .map((scene, index) =>
            !scene.imageUrl && (!Array.isArray(scene.elements) || scene.elements.length === 0)
              ? index + 1
              : null
          )
          .filter((sceneNumber) => sceneNumber !== null);
        if (scenesWithoutImages.length > 0) {
          const providerIssue = mediaStats.errors[0]
            ? ` First provider response: ${mediaStats.errors[0].slice(0, 240)}`
            : '';
          throw new Error(
            `Image generation did not return a visible scene image for scene(s) ${scenesWithoutImages.join(', ')}. Rendering stopped instead of using text-only or fallback scenes.${providerIssue}`
          );
        }
      }
      if (resolvedStyle === 'story-mode') {
        const scenesToValidate =
          isLongform && Array.isArray(plan.chapters) && plan.chapters.length > 0
            ? plan.chapters.flatMap((c) => (Array.isArray(c?.scenes) ? c.scenes : []))
            : plan.scenes;
        const unresolvedScenes = getUnresolvedStorySceneNumbers(scenesToValidate);
        const allowImageFallbackAnimation =
          isLongform || (imageProvider === 'hybrid' && unresolvedScenes.length === 0);
        const requiredMovingClips = mediaStats.totalVideoTargets > 0 && !allowImageFallbackAnimation
          ? Math.ceil(mediaStats.totalVideoTargets / 2)
          : 0;
        const insufficientMovingClips =
          mediaStats.videosGenerated < requiredMovingClips;
        if (unresolvedScenes.length > 0 || insufficientMovingClips) {
          const sceneIssue = unresolvedScenes.length > 0
            ? `No generated image or video was available for scene(s) ${unresolvedScenes.join(', ')}.`
            : `Only ${mediaStats.videosGenerated} of ${mediaStats.totalVideoTargets} requested video/animation clips were generated; at least ${requiredMovingClips} are needed.`;
          const providerIssue = mediaStats.errors[0]
            ? ` Provider response: ${mediaStats.errors[0].slice(0, 240)}`
            : ` Check your ${imageProvider === 'cloudflare' ? 'Cloudflare Workers AI' : 'Gemini'} account and model access.`;
          throw new Error(
            `Story Mode stopped before rendering instead of substituting placeholder artwork. ${sceneIssue}${insufficientMovingClips ? ' The result would otherwise be mostly still frames.' : ''}${providerIssue}`
          );
        }
        if (imageProvider === 'hybrid' && mediaStats.totalVideoTargets > 0 && mediaStats.videosGenerated === 0) {
          updateJob(jobId, {
            stage: 'artwork',
            message: `Gemini video clip limit reached; animating all ${mediaStats.imagesGenerated} Gemini + Cloudflare scene visuals with Remotion camera motion.`,
            progress: 24,
          });
        }
      }
      await checkpointJob(jobId, { phase: 'voiceover', plan });
      if (
        resolvedStyle === 'story-mode' &&
        (mediaStats.totalVideoTargets > 0 || mediaStats.errors.length > 0)
      ) {
        const message = mediaStats.totalVideoTargets > 0
          ? mediaStats.videosGenerated === mediaStats.totalVideoTargets
            ? `Generated ${mediaStats.videosGenerated} selected video/animation clips and ${mediaStats.imagesGenerated} images.`
            : `Generated ${mediaStats.videosGenerated}/${mediaStats.totalVideoTargets} selected clips; missing clips will use scene keyframes.`
          : `Generated ${mediaStats.imagesGenerated} story images.`;
        const issueSummary = mediaStats.errors.length > 0
          ? ` ${mediaStats.errors.length} media issue(s); first: ${mediaStats.errors[0].slice(0, 180)}`
          : '';
        updateJob(jobId, { stage: 'artwork', message: `${message}${issueSummary}`, progress: 24 });
      }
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
    if (isLongform && (!Array.isArray(plan.chapters) || plan.chapters.length <= 1)) {
      const targetMins = Math.max(2, Number(targetDurationMinutes) || 5);
      const fallbackCount = Math.max(4, Math.min(12, Math.round(targetMins)));
      const fullWords = String(plan.voiceoverScript || prompt || '').trim().split(/\s+/).filter(Boolean);
      const baseScenes = Array.isArray(plan.scenes) && plan.scenes.length > 0 ? plan.scenes : [];
      plan.chapters = Array.from({ length: fallbackCount }, (_, idx) => {
        const start = Math.floor((idx * fullWords.length) / fallbackCount);
        const end = Math.floor(((idx + 1) * fullWords.length) / fallbackCount);
        const sliceText = fullWords.slice(start, end).join(' ') || `${plan.title || 'Chapter'} — Part ${idx + 1}.`;
        const chapterScene = baseScenes[idx % Math.max(1, baseScenes.length)] || {
          layout: resolvedStyle === 'story-mode' ? 'story-frame' : 'centered',
          sceneDescription: `Chapter ${idx + 1}`,
        };
        return {
          chapterNumber: idx + 1,
          title: `Chapter ${idx + 1}`,
          narration: sliceText,
          scenes: alignNarrationToScenes([{ ...chapterScene }], sliceText),
        };
      });
    }

    if (isLongform && plan.chapters && plan.chapters.length > 1) {
      const chapters = plan.chapters;
      const totalChapters = chapters.length;
      const chapterVideos = [];
      let chapterProgress = checkpoint.chapterProgress || {};

      for (let i = 0; i < totalChapters; i++) {
        const chapter = chapters[i];
        const chapterNum = i + 1;
        const savedChapter = chapterProgress[chapterNum] || {};
        const baseProgress = 15 + Math.round((i / totalChapters) * 75);
        const chapterProgressSpan = Math.max(1, Math.round(75 / totalChapters));

        updateJob(jobId, {
          stage: `chapter-${chapterNum}`,
          message: `Chapter ${chapterNum}/${totalChapters}: "${chapter.title}" — Synthesizing voice actor...`,
          progress: baseProgress,
        });

        const voiceoverBase = join(AUDIO_OUTPUT_DIR, `tts-${jobId}-ch${chapterNum}`);
        let finalVoiceoverPath =
          savedChapter.voiceoverPath && fs.existsSync(savedChapter.voiceoverPath)
            ? savedChapter.voiceoverPath
            : fs.existsSync(`${voiceoverBase}.wav`)
              ? `${voiceoverBase}.wav`
              : fs.existsSync(`${voiceoverBase}.mp3`)
                ? `${voiceoverBase}.mp3`
                : null;

        if (!finalVoiceoverPath && voiceoverProvider !== 'captions') {
          try {
            const ttsResult = await generateNarration(chapter.narration, voiceoverBase, chosenVoice, chosenStyle);
            finalVoiceoverPath = ttsResult.outputPath;
          } catch (ttsErr) {
            if (resolvedStyle === 'story-mode') {
              throw new Error(`Story Mode narration generation failed for chapter ${chapterNum}: ${ttsErr.message}`);
            }
            console.warn(`TTS for chapter ${chapterNum} error:`, ttsErr.message);
          }
        }

        const chapterWordCount = Math.max(1, String(chapter.narration || '').trim().split(/\s+/).filter(Boolean).length);
        const targetSecsPerChapter = Math.max(20, Math.round((Number(targetDurationMinutes) * 60) / totalChapters));
        const estimatedSpokenSecs = Math.max(15, Math.round((chapterWordCount / 145) * 60));
        const chapterDuration = Number(savedChapter.duration) > 0
          ? Number(savedChapter.duration)
          : finalVoiceoverPath
            ? Math.max(10, getAudioDuration(finalVoiceoverPath))
            : Math.max(targetSecsPerChapter, estimatedSpokenSecs);
        chapterProgress = {
          ...chapterProgress,
          [chapterNum]: {
            ...savedChapter,
            voiceoverPath: finalVoiceoverPath,
            duration: chapterDuration,
          },
        };
        await checkpointJob(jobId, { phase: 'chapter', plan, chapterProgress });

        const alignedChapterScenes = Array.isArray(chapter.scenes) && chapter.scenes.length > 0
          ? alignNarrationToScenes(chapter.scenes, chapter.narration)
          : [
              {
                layout: resolvedStyle === 'story-mode' ? 'story-frame' : (chapter.layout || (i % 2 === 0 ? 'centered' : 'orbital-stage')),
                narrationCue: chapter.narration,
                durationRatio: chapterWordCount,
                transition: chapter.transition || { type: 'cross-dissolve', durationFrames: 12 },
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
            ];

        const chapterProps = {
          aspectRatio: resolvedRatio,
          templateStyle: resolvedStyle,
          durationSeconds: chapterDuration,
          subtitles: chapter.narration,
          globalStyle: plan.globalStyle || { primaryColor: '#ef233c' },
          colorPalette: plan.colorPalette,
          scenes: alignedChapterScenes,
        };

        const composition = await selectComposition({
          serveUrl,
          id: 'FreeformCanvas',
          inputProps: chapterProps,
          ...(RENDER_CHROMIUM_OPTIONS ? { chromiumOptions: RENDER_CHROMIUM_OPTIONS } : {}),
        });

        const rawChapterLocation = join(OUTPUT_DIR, `raw-${jobId}-ch${chapterNum}.mp4`);
        const finalChapterLocation = join(OUTPUT_DIR, `ch-${jobId}-ch${chapterNum}.mp4`);
        const savedChapterProgress = chapterProgress[chapterNum] || {};
        const rawRenderComplete =
          savedChapterProgress.rawRenderComplete && fs.existsSync(rawChapterLocation);

        if (!rawRenderComplete) {
          updateJob(jobId, {
            stage: `render-ch-${chapterNum}`,
            message: `Chapter ${chapterNum}/${totalChapters}: Rendering visuals (${chapterDuration}s)...`,
            progress: baseProgress + 1,
          });

          let lastChapterSent = 0;
          await renderMedia({
            composition,
            serveUrl,
            codec: 'h264',
            imageFormat: 'jpeg',
            jpegQuality: 80,
            concurrency: cpuCount,
            scale: resolveRenderScale(quality, IS_CLOUD_LOW_MEM),
            outputLocation: rawChapterLocation,
            inputProps: chapterProps,
            ...(RENDER_CHROMIUM_OPTIONS ? { chromiumOptions: RENDER_CHROMIUM_OPTIONS } : {}),
            onProgress: ({ progress, renderedFrames }) => {
              const now = Date.now();
              if (now - lastChapterSent < 1800 && progress < 1) return;
              lastChapterSent = now;
              updateJob(jobId, {
                stage: `render-ch-${chapterNum}`,
                message: `Chapter ${chapterNum}/${totalChapters}: Rendering frames (${renderedFrames}/${composition.durationInFrames}) · ${Math.round(progress * 100)}%`,
                progress: Math.min(92, baseProgress + Math.round(progress * chapterProgressSpan)),
              });
            },
          });
          chapterProgress = {
            ...chapterProgress,
            [chapterNum]: {
              ...savedChapterProgress,
              rawRenderComplete: true,
              muxComplete: false,
            },
          };
          await checkpointJob(jobId, { phase: 'chapter', plan, chapterProgress });
        }

        const currentChapterProgress = chapterProgress[chapterNum] || {};
        const muxComplete =
          currentChapterProgress.muxComplete && fs.existsSync(finalChapterLocation);
        if (!muxComplete) {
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
          unlink(rawChapterLocation).catch(() => {});
          chapterProgress = {
            ...chapterProgress,
            [chapterNum]: {
              ...currentChapterProgress,
              muxComplete: true,
            },
          };
          await checkpointJob(jobId, { phase: 'chapter', plan, chapterProgress });
        }

        chapterVideos.push(finalChapterLocation);
      }

      updateJob(jobId, {
        stage: 'concatenating',
        message: `Stitching all ${totalChapters} chapters into full-length YouTube video...`,
        progress: 94,
      });

      const finalId = resolvedStyle === 'story-mode' ? jobId : randomUUID();
      const finalFilename = `longform-${finalId}.mp4`;
      const finalOutputLocation = join(OUTPUT_DIR, finalFilename);

      if (!(checkpoint.longformVideoComplete && fs.existsSync(finalOutputLocation))) {
        const concatListContent = chapterVideos.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n');
        const concatListPath = join(OUTPUT_DIR, `concat-${jobId}.txt`);
        await writeFile(concatListPath, concatListContent, 'utf-8');

        execSync(`ffmpeg -y -f concat -safe 0 -i "${concatListPath}" -c copy "${finalOutputLocation}"`, {
          stdio: 'pipe',
        });
        unlink(concatListPath).catch(() => {});
        for (const chPath of chapterVideos) {
          unlink(chPath).catch(() => {});
        }
        await checkpointJob(jobId, { phase: 'manifest', plan, longformVideoComplete: true });
      }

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
      await persistJobState(jobId);
      return;
    }

    // ==========================================
    // UNIFIED SMART DIRECTED VIDEO FLOW
    // ==========================================
    updateJob(jobId, {
      stage: 'tts',
      message: voiceoverProvider === 'captions'
        ? 'Using on-screen subtitles; spoken narration is turned off.'
        : voiceoverProvider === 'cloudflare'
          ? 'Generating spoken narration with Cloudflare Aura...'
          : voiceoverProvider === 'hybrid'
            ? `Voice Actor (${chosenVoice}): Synthesizing Gemini narration (Cloudflare Aura backup ready)...`
            : isLocalRemotion && !geminiApiKey
              ? 'Using the scene-matched captions; skipping Gemini voiceover...'
              : `Voice Actor (${chosenVoice}): Synthesizing narration...`,
      progress: 20,
    });

    const voiceoverBase = join(AUDIO_OUTPUT_DIR, `voiceover-${jobId}`);
    let finalVoiceoverPath =
      checkpoint.voiceoverPath && fs.existsSync(checkpoint.voiceoverPath)
        ? checkpoint.voiceoverPath
        : fs.existsSync(`${voiceoverBase}.wav`)
          ? `${voiceoverBase}.wav`
          : fs.existsSync(`${voiceoverBase}.mp3`)
            ? `${voiceoverBase}.mp3`
            : null;

    if (!finalVoiceoverPath && voiceoverProvider !== 'captions') {
      try {
        const ttsResult = await generateNarration(plan.voiceoverScript, voiceoverBase, chosenVoice, chosenStyle);
        finalVoiceoverPath = ttsResult.outputPath;
        if (ttsResult.fallbackUsed) {
          updateJob(jobId, {
            stage: 'tts',
            message: `Gemini voiceover unavailable (${ttsResult.primaryError?.slice(0, 120) || 'limit reached'}); switched seamlessly to Cloudflare Aura narration.`,
            progress: 24,
          });
        }
      } catch (ttsErr) {
        if (resolvedStyle === 'story-mode') {
          throw new Error(`Story Mode narration generation failed: ${ttsErr.message}`);
        }
        console.warn('Voiceover generation note:', ttsErr.message);
        updateJob(jobId, {
          stage: 'tts',
          message: `Voiceover could not be generated; continuing with on-screen subtitles only. ${ttsErr.message.slice(0, 180)}`,
          progress: 24,
        });
      }
    } else if (!finalVoiceoverPath) {
      console.info('Rendering with on-screen subtitles only; spoken narration was not selected.');
    }

    // Actual duration is governed by voiceover length
    const calculatedDuration = checkpoint.calculatedDuration ||
      (finalVoiceoverPath
        ? Math.max(6, getAudioDuration(finalVoiceoverPath))
        : isLocalRemotion
          ? Math.max(Number(durationSeconds) || 15, Number(plan.suggestedDurationSeconds) || 0)
          : Number(durationSeconds) || 15);
    await checkpointJob(jobId, {
      phase: 'render',
      plan,
      voiceoverPath: finalVoiceoverPath,
      calculatedDuration,
    });

    updateJob(jobId, {
      stage: 'composing',
      message: 'Composing bespoke visual motion scenes...',
      progress: 35,
    });

    const finalCanvasProps = {
      aspectRatio: resolvedRatio,
      templateStyle: resolvedStyle,
      durationSeconds: calculatedDuration,
      subtitles: isLocalRemotion ? '' : plan.subtitles || plan.voiceoverScript,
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

    const id = resolvedStyle === 'story-mode' ? jobId : randomUUID();
    const rawFilename = `${id}-raw.mp4`;
    const finalFilename = `${id}.mp4`;
    const rawOutputLocation = join(OUTPUT_DIR, rawFilename);
    const finalOutputLocation = join(OUTPUT_DIR, finalFilename);

    const rawRenderComplete =
      resolvedStyle === 'story-mode' &&
      checkpoint.rawRenderComplete &&
      fs.existsSync(rawOutputLocation);
    if (!rawRenderComplete) {
      let lastSent = 0;
      await renderMedia({
        composition,
        serveUrl,
        codec: 'h264',
        imageFormat: 'jpeg',
        jpegQuality: 80,
        concurrency: cpuCount,
        scale: resolveRenderScale(quality, IS_CLOUD_LOW_MEM),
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
      await checkpointJob(jobId, {
        phase: 'mux',
        plan,
        voiceoverPath: finalVoiceoverPath,
        calculatedDuration,
        rawRenderComplete: true,
        rawOutputLocation,
      });
    }

    updateJob(jobId, {
      stage: 'audio-mux',
      message: rawRenderComplete
        ? 'Resuming from completed render: muxing speech track + background music...'
        : 'Muxing speech track + background music with ducking...',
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
    await persistJobState(jobId);
  } catch (err) {
    console.error('❌ Video generation error:', err);
    const failedJob = jobs.get(jobId);
    if (failedJob) failedJob.running = false;
    updateJob(jobId, {
      status: 'error',
      stage: 'error',
      message: err.message || 'Failed to generate video',
      error: err.stack || err.message || 'Failed to generate video',
    });
    try {
      await persistJobState(jobId);
    } catch (checkpointErr) {
      console.error('Failed to persist resumable Story Mode job:', checkpointErr);
      updateJob(jobId, {
        message: `${err.message || 'Video generation failed'} Checkpoint save also failed: ${checkpointErr.message}`,
      });
    }
  } finally {
    const job = jobs.get(jobId);
    if (job) job.running = false;
    try {
      await persistJobState(jobId);
    } catch (checkpointErr) {
      console.error('Failed to persist final Story Mode job state:', checkpointErr);
    }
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
    const {
      apiKey,
      imageProvider = 'gemini',
      cloudflareAccountId,
      cloudflareApiToken,
      prompt,
      durationSeconds,
      isLongform,
      targetDurationMinutes,
      templateStyle,
      aspectRatio,
    } = req.body || {};
    const hasApiKey = typeof apiKey === 'string' && Boolean(apiKey.trim());
    if (!prompt?.trim()) {
      return res.status(400).json({ error: 'Please describe your video idea.' });
    }

    const localPlan = createLocalPenExplainer(prompt.trim(), {
      templateStyle: templateStyle === 'story-mode' ? 'story-mode' : 'motion-graphics',
      aspectRatio: aspectRatio || (templateStyle === 'story-mode' ? '9:16' : '16:9'),
      durationSeconds: Number(durationSeconds) || 15,
      isLongform: Boolean(isLongform),
    });
    if (localPlan) {
      return res.json({ success: true, plan: localPlan });
    }

    const hasCloudflareCreds =
      typeof cloudflareAccountId === 'string' &&
      Boolean(cloudflareAccountId.trim()) &&
      typeof cloudflareApiToken === 'string' &&
      Boolean(cloudflareApiToken.trim());

    if (!['cloudflare', 'gemini', 'hybrid'].includes(imageProvider)) {
      return res.status(400).json({ error: 'Choose a supported AI provider.' });
    }
    if (imageProvider === 'gemini' && !hasApiKey) {
      return res.status(400).json({ error: 'Gemini API key is required for Gemini planning.' });
    }
    if (imageProvider === 'cloudflare' && !hasCloudflareCreds) {
      return res.status(400).json({ error: 'Enter your Cloudflare Account ID and API token to plan with Workers AI.' });
    }
    if (imageProvider === 'hybrid' && !hasApiKey && !hasCloudflareCreds) {
      return res.status(400).json({ error: 'Enter a Gemini API key and/or Cloudflare credentials for Hybrid mode.' });
    }

    const plan = await directVideoPrompt({
      apiKey: hasApiKey ? apiKey.trim() : '',
      cloudflareAccountId: typeof cloudflareAccountId === 'string' ? cloudflareAccountId.trim() : '',
      cloudflareApiToken: typeof cloudflareApiToken === 'string' ? cloudflareApiToken.trim() : '',
      planningProvider: imageProvider,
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
    if (voiceoverText && !apiKey?.trim()) {
      return res.status(400).json({
        error: 'Gemini API key is required to generate narration.',
      });
    }
    if (voiceoverText) {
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

app.post('/api/verify-cloudflare', async (req, res) => {
  const { cloudflareAccountId, cloudflareApiToken } = req.body || {};
  if (
    typeof cloudflareAccountId !== 'string' ||
    !cloudflareAccountId.trim() ||
    typeof cloudflareApiToken !== 'string' ||
    !cloudflareApiToken.trim()
  ) {
    return res.status(400).json({
      valid: false,
      error: 'Enter your Cloudflare Account ID and API token first.',
    });
  }

  try {
    const modelSearchUrl = new URL(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cloudflareAccountId.trim())}/ai/models/search`
    );
    modelSearchUrl.searchParams.set('search', '@cf/black-forest-labs/flux-1-schnell');
    const response = await fetch(modelSearchUrl, {
      headers: { Authorization: `Bearer ${cloudflareApiToken.trim()}` },
      signal: AbortSignal.timeout(10000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.success !== true) {
      const details = Array.isArray(data.errors)
        ? data.errors.map((item) => item?.message).filter(Boolean).join('; ')
        : '';
      return res.status(response.status === 401 || response.status === 403 ? 401 : 502).json({
        valid: false,
        error: details || `Cloudflare connection check failed (HTTP ${response.status}).`,
      });
    }

    res.json({
      valid: true,
      message: 'Cloudflare account access verified; model access is checked when you generate.',
    });
  } catch (err) {
    const message = err?.name === 'TimeoutError'
      ? 'Timed out checking Cloudflare. Check your internet connection and try again.'
      : err?.message || 'Cloudflare connection check failed.';
    res.status(502).json({ valid: false, error: message });
  }
});

app.get('/api/videos', async (req, res) => {
  const videos = await readManifest();
  res.json({ videos });
});

app.post('/api/generate-video', async (req, res) => {
  const requestBody = req.body || {};
  const imageProvider = requestBody.imageProvider || 'cloudflare';
  const { apiKey, prompt } = requestBody;
  const hasApiKey = typeof apiKey === 'string' && Boolean(apiKey.trim());
  const voiceoverProvider =
    requestBody.voiceoverProvider || (hasApiKey ? 'gemini' : 'captions');
  const effectiveRequestBody = { ...requestBody, imageProvider, voiceoverProvider };

  const hasCloudflareCreds =
    typeof requestBody.cloudflareAccountId === 'string' &&
    Boolean(requestBody.cloudflareAccountId.trim()) &&
    typeof requestBody.cloudflareApiToken === 'string' &&
    Boolean(requestBody.cloudflareApiToken.trim());

  if (!['cloudflare', 'gemini', 'hybrid'].includes(imageProvider)) {
    return res.status(400).json({ error: 'Choose a supported AI provider.' });
  }
  if (!['captions', 'cloudflare', 'gemini', 'hybrid'].includes(voiceoverProvider)) {
    return res.status(400).json({ error: 'Choose a supported narration provider.' });
  }
  if (!prompt || prompt.trim().length < 3) {
    return res.status(400).json({ error: 'Please describe the video or prompt.' });
  }
  let localPlan = null;
  if (
    requestBody.reviewedPlan?.visualEngine === 'remotion-local' &&
    requestBody.reviewedPlan?.localExplainerType === 'pen'
  ) {
    localPlan = requestBody.reviewedPlan;
  } else if (!requestBody.reviewedPlan) {
    localPlan = createLocalPenExplainer(prompt.trim(), {
      templateStyle: requestBody.templateStyle === 'story-mode' ? 'story-mode' : 'motion-graphics',
      aspectRatio: requestBody.aspectRatio || '16:9',
      durationSeconds: Number(requestBody.durationSeconds) || 15,
      isLongform: requestBody.mode === 'longform',
    });
  }
  const needsAiPlanning = !requestBody.reviewedPlan?.voiceoverScript && !localPlan;
  if (needsAiPlanning && imageProvider === 'gemini' && !hasApiKey) {
    return res.status(400).json({ error: 'Enter a Gemini API key or switch AI Provider to Cloudflare/Hybrid.' });
  }
  if (voiceoverProvider === 'gemini' && !hasApiKey) {
    return res.status(400).json({ error: 'Enter a Gemini API key for Gemini narration, or choose Cloudflare Aura / Hybrid / Captions.' });
  }
  if (voiceoverProvider === 'hybrid' && !hasApiKey && !hasCloudflareCreds) {
    return res.status(400).json({ error: 'Enter a Gemini API key or Cloudflare credentials for Hybrid narration.' });
  }
  if (imageProvider === 'hybrid' && !hasApiKey && !hasCloudflareCreds) {
    return res.status(400).json({ error: 'Enter Gemini and/or Cloudflare credentials for Hybrid mode.' });
  }
  const needsCloudflare =
    (imageProvider === 'cloudflare' &&
      (needsAiPlanning || (requestBody.includeAiVisuals !== false && !localPlan))) ||
    voiceoverProvider === 'cloudflare';
  if (needsCloudflare && !hasCloudflareCreds) {
    return res.status(400).json({
      error: 'Enter your Cloudflare Account ID and API token for Workers AI planning, FLUX visuals, or Aura narration.',
    });
  }

  const requestedJobId = typeof requestBody.jobId === 'string' ? requestBody.jobId : '';
  const jobId = JOB_ID_PATTERN.test(requestedJobId) ? requestedJobId : randomUUID();
  if (jobs.has(jobId)) return res.json({ jobId });
  try {
    if (await readPersistedJob(jobId)) {
      return res.status(409).json({ error: 'This Story Mode job already exists. Continue it from its saved checkpoint.' });
    }
  } catch (err) {
    return res.status(500).json({ error: `Could not check the saved job checkpoint: ${err.message}` });
  }

  const resumeSupported =
    requestBody.templateStyle === 'story-mode' ||
    requestBody.reviewedPlan?.templateStyle === 'story-mode';
  jobs.set(jobId, {
    id: jobId,
    status: 'queued',
    stage: 'queued',
    message: 'Starting production job...',
    progress: 2,
    video: null,
    error: null,
    clients: new Set(),
    running: true,
    resumeSupported,
    body: removeApiKey(effectiveRequestBody),
    checkpoint: { phase: 'planning' },
    createdAt: new Date().toISOString(),
  });

  try {
    await persistJobState(jobId);
  } catch (err) {
    jobs.delete(jobId);
    return res.status(500).json({ error: `Could not save Story Mode resume state: ${err.message}` });
  }

  runVideoJob(jobId, effectiveRequestBody);
  res.json({ jobId });
});

app.post('/api/jobs/:id/continue', async (req, res) => {
  const jobId = req.params.id;
  const { apiKey, cloudflareApiToken, cloudflareAccountId } = req.body || {};

  let job = jobs.get(jobId);
  if (!job) {
    let savedState;
    try {
      savedState = await readPersistedJob(jobId);
    } catch (err) {
      return res.status(500).json({ error: `Could not read the saved job checkpoint: ${err.message}` });
    }
    if (!savedState) return res.status(404).json({ error: 'No saved job checkpoint was found.' });
    const interrupted = savedState.status === 'running' || savedState.status === 'queued';
    job = {
      ...savedState,
      status: interrupted ? 'error' : savedState.status,
      stage: interrupted ? 'interrupted' : savedState.stage,
      message: interrupted ? 'The server stopped during this job. Continue from its last checkpoint.' : savedState.message,
      error: interrupted ? 'Job interrupted before completion.' : savedState.error,
      clients: new Set(),
      running: false,
      body: removeApiKey(savedState.body),
      resumeSupported: savedState.resumeSupported === true,
    };
    jobs.set(jobId, job);
  }

  if (!job.resumeSupported) {
    return res.status(400).json({ error: 'Continue is currently available for Story Mode jobs.' });
  }
  const hasCfCreds =
    typeof cloudflareApiToken === 'string' &&
    Boolean(cloudflareApiToken.trim()) &&
    typeof cloudflareAccountId === 'string' &&
    Boolean(cloudflareAccountId.trim());
  const hasGeminiCreds = typeof apiKey === 'string' && Boolean(apiKey.trim());
  if (job.body?.imageProvider === 'cloudflare' && !hasCfCreds) {
    return res.status(400).json({
      error: 'Enter your Cloudflare Account ID and API token to continue this job.',
    });
  }
  if (job.body?.voiceoverProvider === 'cloudflare' && !hasCfCreds) {
    return res.status(400).json({ error: 'Enter your Cloudflare Account ID and API token to continue narration.' });
  }
  if (
    (job.body?.imageProvider === 'gemini' || job.body?.voiceoverProvider === 'gemini') &&
    !hasGeminiCreds
  ) {
    return res.status(400).json({ error: 'Enter your Gemini API key to continue this saved job.' });
  }
  if (
    (job.body?.imageProvider === 'hybrid' || job.body?.voiceoverProvider === 'hybrid') &&
    !hasGeminiCreds &&
    !hasCfCreds
  ) {
    return res.status(400).json({ error: 'Enter Gemini and/or Cloudflare credentials to continue this Hybrid job.' });
  }
  if (job.status === 'done') {
    return res.status(409).json({ error: 'This job has already completed.' });
  }
  if (job.running || job.status === 'running') {
    return res.json({ jobId, alreadyRunning: true });
  }

  job.status = 'running';
  job.stage = job.checkpoint?.phase || 'planning';
  job.message = 'Continuing Story Mode from the last saved checkpoint...';
  job.error = null;
  job.running = true;
  try {
    await persistJobState(jobId);
  } catch (err) {
    job.status = 'error';
    job.running = false;
    job.error = err.message;
    return res.status(500).json({ error: `Could not update the saved job checkpoint: ${err.message}` });
  }

  runVideoJob(jobId, { ...job.body, apiKey, cloudflareApiToken, cloudflareAccountId }, job.checkpoint);
  res.json({ jobId, alreadyRunning: false });
});

app.get('/api/jobs/:id', async (req, res) => {
  const jobId = req.params.id;
  let job = jobs.get(jobId);
  if (!job) {
    try {
      const savedState = await readPersistedJob(jobId);
      if (savedState) {
        return res.json({
          id: savedState.id,
          status: savedState.status,
          stage: savedState.stage,
          message: savedState.message,
          progress: savedState.progress || 0,
          video: savedState.video || null,
          error: savedState.error || null,
          running: false,
        });
      }
    } catch {
      // Ignore read error and return 404
    }
    return res.status(404).json({ error: 'Job not found' });
  }

  return res.json({
    id: job.id,
    status: job.status,
    stage: job.stage,
    message: job.message,
    progress: job.progress,
    video: job.video || null,
    error: job.error || null,
    running: Boolean(job.running),
  });
});

app.get('/api/jobs/:id/stream', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) {
    return res.status(404).json({ error: 'Job not found' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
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

  const heartbeat = setInterval(() => {
    if (res.writableEnded || job.status === 'done' || job.status === 'error') {
      clearInterval(heartbeat);
      return;
    }
    res.write(': keepalive\n\n');
  }, 12000);

  job.clients.add(res);
  req.on('close', () => {
    clearInterval(heartbeat);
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
