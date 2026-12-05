import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, readFile, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { generateCloudflareVoiceover, generateHybridVoiceover } from './ttsEngine.js';

test('Cloudflare Aura saves MP3 bytes and maps the selected voice to an Aura speaker', async () => {
  const originalFetch = globalThis.fetch;
  const directory = await mkdtemp(join(tmpdir(), 'aura-tts-test-'));
  const outputPath = join(directory, 'voiceover.mp3');
  const audioBytes = Buffer.from([0x49, 0x44, 0x33, 0x04, 0x00]);
  let requestUrl = '';
  let requestBody;
  globalThis.fetch = async (url, options) => {
    requestUrl = String(url);
    requestBody = JSON.parse(options.body);
    return new Response(audioBytes, {
      status: 200,
      headers: { 'content-type': 'audio/mpeg' },
    });
  };

  try {
    const result = await generateCloudflareVoiceover({
      accountId: 'account-id',
      apiToken: 'test-token',
      text: 'A tiny metal ball carries ink onto the page.',
      voice: 'Charon',
      outputPath,
    });

    assert.match(requestUrl, /@cf\/deepgram\/aura-1$/);
    assert.deepEqual(requestBody, {
      text: 'A tiny metal ball carries ink onto the page.',
      speaker: 'zeus',
      encoding: 'mp3',
    });
    assert.equal(result, outputPath);
    assert.deepEqual(await readFile(outputPath), audioBytes);
  } finally {
    globalThis.fetch = originalFetch;
    await rm(directory, { recursive: true, force: true });
  }
});

test('Cloudflare Aura API errors are reported without writing an audio file', async () => {
  const originalFetch = globalThis.fetch;
  const directory = await mkdtemp(join(tmpdir(), 'aura-tts-error-test-'));
  const outputPath = join(directory, 'voiceover.mp3');
  globalThis.fetch = async () => new Response(JSON.stringify({
    errors: [{ message: 'Aura model is unavailable for this account.' }],
  }), { status: 403, headers: { 'content-type': 'application/json' } });

  try {
    await assert.rejects(
      generateCloudflareVoiceover({
        accountId: 'account-id',
        apiToken: 'test-token',
        text: 'Narration.',
        outputPath,
      }),
      /Aura model is unavailable/
    );
    await assert.rejects(readFile(outputPath), { code: 'ENOENT' });
  } finally {
    globalThis.fetch = originalFetch;
    await rm(directory, { recursive: true, force: true });
  }
});


test('generateHybridVoiceover falls back to Cloudflare Aura MP3 when Gemini TTS fails or hits quota', async () => {
  const originalFetch = globalThis.fetch;
  const directory = await mkdtemp(join(tmpdir(), 'hybrid-tts-test-'));
  const wavOutputPath = join(directory, 'voiceover.wav');
  const mp3OutputPath = join(directory, 'voiceover.mp3');
  const audioBytes = Buffer.from([0x49, 0x44, 0x33, 0x04, 0x00]);

  globalThis.fetch = async (url) => {
    if (String(url).includes('api.cloudflare.com')) {
      return new Response(audioBytes, {
        status: 200,
        headers: { 'content-type': 'audio/mpeg' },
      });
    }
    return new Response(JSON.stringify({ error: { message: '429 quota exceeded' } }), {
      status: 429,
      headers: { 'content-type': 'application/json' },
    });
  };

  try {
    const result = await generateHybridVoiceover({
      apiKey: 'mock-gemini-key',
      accountId: 'account-id',
      apiToken: 'test-token',
      text: 'Gemini voice hit quota, so Cloudflare Aura stepped in.',
      voice: 'Charon',
      wavOutputPath,
      mp3OutputPath,
    });

    assert.equal(result.provider, 'cloudflare');
    assert.equal(result.fallbackUsed, true);
    assert.equal(result.outputPath, mp3OutputPath);
    assert.deepEqual(await readFile(mp3OutputPath), audioBytes);
  } finally {
    globalThis.fetch = originalFetch;
    await rm(directory, { recursive: true, force: true });
  }
});


test('Cloudflare Aura splits long narration >850 chars across chunks and concatenates MP3 audio', async () => {
  const originalFetch = globalThis.fetch;
  const directory = await mkdtemp(join(tmpdir(), 'aura-chunk-test-'));
  const outputPath = join(directory, 'long-chapter.mp3');
  const chunk1 = Buffer.from([0x49, 0x44, 0x33, 0x01]);
  const chunk2 = Buffer.from([0xff, 0xfb, 0x90, 0x02]);
  let requests = 0;

  globalThis.fetch = async () => {
    requests++;
    return new Response(requests === 1 ? chunk1 : chunk2, {
      status: 200,
      headers: { 'content-type': 'audio/mpeg' },
    });
  };

  try {
    const longSentence = 'The farmer walked down the dew-covered trail before sunrise. ';
    const longText = longSentence.repeat(20); // ~1200 chars -> 2 chunks
    await generateCloudflareVoiceover({
      accountId: 'account-id',
      apiToken: 'test-token',
      text: longText,
      voice: 'Charon',
      outputPath,
    });

    assert.equal(requests, 2);
    assert.deepEqual(await readFile(outputPath), Buffer.concat([chunk1, chunk2]));
  } finally {
    globalThis.fetch = originalFetch;
    await rm(directory, { recursive: true, force: true });
  }
});
