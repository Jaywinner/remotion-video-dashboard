import { GoogleGenAI } from '@google/genai';
import { writeFile, mkdir, rename, unlink } from 'fs/promises';
import { join, dirname } from 'path';
import { randomUUID } from 'crypto';

/**
 * Gemini 3.8 Flash TTS Engine
 * Generates high-quality voiceover audio from text using Gemini's TTS API.
 */

// Available preset voices
export const VOICES = [
  { id: 'Puck', label: 'Puck', desc: 'Youthful, energetic male' },
  { id: 'Charon', label: 'Charon', desc: 'Deep, authoritative male' },
  { id: 'Kore', label: 'Kore', desc: 'Warm, friendly female' },
  { id: 'Fenrir', label: 'Fenrir', desc: 'Bold, dramatic male' },
  { id: 'Aoede', label: 'Aoede', desc: 'Smooth, elegant female' },
  { id: 'Leda', label: 'Leda', desc: 'Calm, soothing female' },
  { id: 'Orus', label: 'Orus', desc: 'Confident, clear male' },
  { id: 'Zephyr', label: 'Zephyr', desc: 'Bright, cheerful neutral' },
];

// Voice style presets
export const VOICE_STYLES = [
  'neutral and clear',
  'cheerful and friendly',
  'calm and relaxed',
  'dramatic and intense',
  'energetic and excited',
  'warm and conversational',
  'serious and professional',
  'storytelling and narrative',
  'enthusiastic and passionate',
  'contemplative and thoughtful',
];

const TTS_MODEL = 'gemini-3.8-flash-tts';

async function writeAudioAtomically(outputPath, audioBuffer) {
  await mkdir(dirname(outputPath), { recursive: true });
  const tempPath = `${outputPath}.${randomUUID()}.tmp`;
  try {
    await writeFile(tempPath, audioBuffer);
    await rename(tempPath, outputPath);
  } catch (err) {
    try {
      await unlink(tempPath);
    } catch (cleanupError) {
      if (cleanupError.code !== 'ENOENT') {
        console.warn(`Could not remove incomplete audio ${tempPath}:`, cleanupError.message);
      }
    }
    throw err;
  }
}

/**
 * Generate single-speaker voiceover audio.
 * @param {Object} options
 * @param {string} options.apiKey - Gemini API key
 * @param {string} options.text - Text to speak
 * @param {string} options.voice - Voice name (e.g., 'Puck', 'Kore')
 * @param {string} options.style - Voice style (e.g., 'cheerful and friendly')
 * @param {string} options.outputPath - Where to save the WAV file
 * @returns {Promise<string>} Path to the generated WAV file
 */
export async function generateVoiceover({
  apiKey,
  text,
  voice = 'Puck',
  style = 'neutral and clear',
  outputPath,
}) {
  const client = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: 'v1beta' } });

  const interaction = await client.interactions.create({
    model: TTS_MODEL,
    input: [{
      type: 'user_input',
      content: [{
        type: 'text',
        text: text,
        annotations: [{
          type: 'speech_metadata',
          style: style,
        }],
      }],
    }],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [
        { voice: voice },
      ],
    },
  });

  if (!interaction.output_audio?.data) {
    throw new Error('TTS returned no audio data');
  }

  const audioBuffer = Buffer.from(interaction.output_audio.data, 'base64');
  await writeAudioAtomically(outputPath, audioBuffer);

  return outputPath;
}

const AURA_SPEAKERS = {
  Puck: 'orion',
  Charon: 'zeus',
  Kore: 'hera',
  Fenrir: 'angus',
  Aoede: 'asteria',
  Leda: 'luna',
  Orus: 'arcas',
  Zephyr: 'stella',
};

function splitNarrationIntoChunks(text, maxChars = 850) {
  const clean = String(text || '').trim();
  if (clean.length <= maxChars) return clean ? [clean] : [];
  const sentences = clean.match(/[^.!?]+[.!?]*\s*/g) || [clean];
  const chunks = [];
  let current = '';
  for (const sentence of sentences) {
    if ((current + sentence).trim().length > maxChars && current.trim()) {
      chunks.push(current.trim());
      current = sentence;
    } else {
      current += sentence;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

export async function generateCloudflareVoiceover({
  accountId,
  apiToken,
  text,
  voice = 'Charon',
  outputPath,
}) {
  const endpoint =
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/@cf/deepgram/aura-1`;
  const chunks = splitNarrationIntoChunks(text, 850);
  const buffers = [];

  for (const chunkText of chunks) {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text: chunkText, speaker: AURA_SPEAKERS[voice] || 'zeus', encoding: 'mp3' }),
      signal: AbortSignal.timeout(60000),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      const details = Array.isArray(data.errors)
        ? data.errors.map((item) => item?.message).filter(Boolean).join('; ')
        : '';
      throw new Error(details || `Cloudflare Aura narration failed (HTTP ${response.status}).`);
    }
    if (!response.headers.get('content-type')?.toLowerCase().includes('audio/')) {
      throw new Error('Cloudflare Aura did not return an audio response.');
    }

    const chunkBuffer = Buffer.from(await response.arrayBuffer());
    if (!chunkBuffer.length) {
      throw new Error('Cloudflare Aura returned an empty audio response.');
    }
    buffers.push(chunkBuffer);
  }

  const audioBuffer = Buffer.concat(buffers);
  if (!audioBuffer.length) {
    throw new Error('Cloudflare Aura returned an empty audio response.');
  }
  await writeAudioAtomically(outputPath, audioBuffer);
  return outputPath;
}

/**
 * Generate multi-speaker voiceover audio (e.g., narrator + character).
 * @param {Object} options
 * @param {string} options.apiKey - Gemini API key
 * @param {Array<{speaker: string, text: string, style?: string}>} options.turns - Dialogue turns
 * @param {Array<{speaker: string, voice: string}>} options.speakers - Speaker-to-voice mapping
 * @param {string} options.outputPath - Where to save the WAV file
 * @returns {Promise<string>} Path to the generated WAV file
 */
export async function generateMultiSpeakerVoiceover({ apiKey, turns, speakers, outputPath }) {
  const client = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: 'v1beta' } });

  const content = turns.map(turn => ({
    type: 'text',
    text: turn.text,
    annotations: [{
      type: 'speech_metadata',
      speaker: turn.speaker,
      style: turn.style || 'neutral and clear',
    }],
  }));

  const interaction = await client.interactions.create({
    model: TTS_MODEL,
    input: [{
      type: 'user_input',
      content: content,
    }],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: {
        speakers: speakers.map(s => ({
          speaker: s.speaker,
          voice: s.voice,
        })),
      },
    },
  });

  if (!interaction.output_audio?.data) {
    throw new Error('Multi-speaker TTS returned no audio data');
  }

  await mkdir(dirname(outputPath), { recursive: true });
  const audioBuffer = Buffer.from(interaction.output_audio.data, 'base64');
  await writeFile(outputPath, audioBuffer);

  return outputPath;
}

/**
 * Hybrid voiceover: tries Gemini TTS first (when apiKey is present) and automatically
 * falls back to Cloudflare Aura MP3 if Gemini fails or hits quota.
 */
export async function generateHybridVoiceover({
  apiKey,
  accountId,
  apiToken,
  text,
  voice = 'Charon',
  style = 'storytelling and narrative',
  wavOutputPath,
  mp3OutputPath,
}) {
  const hasGemini = typeof apiKey === 'string' && Boolean(apiKey.trim());
  const hasCloudflare =
    typeof accountId === 'string' &&
    Boolean(accountId.trim()) &&
    typeof apiToken === 'string' &&
    Boolean(apiToken.trim());

  if (!hasGemini && !hasCloudflare) {
    throw new Error('Enter a Gemini API key or Cloudflare credentials for narration.');
  }

  let geminiError = null;
  if (hasGemini) {
    try {
      await generateVoiceover({
        apiKey: apiKey.trim(),
        text,
        voice,
        style,
        outputPath: wavOutputPath,
      });
      return { outputPath: wavOutputPath, provider: 'gemini', fallbackUsed: false };
    } catch (err) {
      geminiError = err;
      if (!hasCloudflare) throw err;
      console.warn(`Gemini TTS failed (${err.message}); falling back to Cloudflare Aura.`);
    }
  }

  await generateCloudflareVoiceover({
    accountId: accountId.trim(),
    apiToken: apiToken.trim(),
    text,
    voice,
    outputPath: mp3OutputPath,
  });
  return {
    outputPath: mp3OutputPath,
    provider: 'cloudflare',
    fallbackUsed: Boolean(geminiError),
    primaryError: geminiError?.message || null,
  };
}

/**
 * Generate voiceover for a chapter of a long-form video.
 * Splits long text into chunks if needed (TTS has input limits).
 * @param {Object} options
 * @param {string} options.apiKey
 * @param {string} options.text - Full narration text for this chapter
 * @param {string} options.voice
 * @param {string} options.style
 * @param {string} options.outputPath
 * @returns {Promise<{path: string, estimatedDurationSecs: number}>}
 */
export async function generateChapterVoiceover({ apiKey, text, voice = 'Puck', style = 'storytelling and narrative', outputPath }) {
  // TTS can handle reasonably long text in a single call
  // Average speaking rate is ~150 words per minute
  const wordCount = text.split(/\s+/).length;
  const estimatedDurationSecs = Math.ceil((wordCount / 150) * 60);

  await generateVoiceover({ apiKey, text, voice, style, outputPath });

  return { path: outputPath, estimatedDurationSecs };
}
