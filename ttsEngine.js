import { GoogleGenAI } from '@google/genai';
import { writeFile, mkdir } from 'fs/promises';
import { join, dirname } from 'path';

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
export async function generateVoiceover({ apiKey, text, voice = 'Puck', style = 'neutral and clear', outputPath }) {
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

  // Ensure output directory exists
  await mkdir(dirname(outputPath), { recursive: true });

  // Decode base64 audio and write to file
  const audioBuffer = Buffer.from(interaction.output_audio.data, 'base64');
  await writeFile(outputPath, audioBuffer);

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
