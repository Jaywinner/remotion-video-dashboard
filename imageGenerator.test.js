import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'fs/promises';
import os from 'os';
import { join } from 'path';
import test from 'node:test';
import { generateHybridSceneImage, populatePlanMediaAssets } from './imageGenerator.js';

test('completed scene images are reused when continuing a story job', async () => {
  const outputDir = await mkdtemp(join(os.tmpdir(), 'story-mode-resume-'));
  const imagePath = join(outputDir, 'scene-1.png');
  const image = Buffer.alloc(512);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(image);
  await writeFile(imagePath, image);

  try {
    const plan = {
      title: 'Resume test',
      visualDirection: {},
      scenes: [{ imagePrompt: 'A completed scene image.', mediaType: 'image' }],
    };
    const result = await populatePlanMediaAssets({
      apiKey: 'not-used-for-completed-assets',
      plan,
      outputDir,
      baseUrl: '/generated/resume-test',
      templateStyle: 'story-mode',
    });

    assert.equal(result.stats.imagesGenerated, 1);
    assert.equal(plan.scenes[0].imageUrl, '/generated/resume-test/scene-1.png');
  } finally {
    await rm(outputDir, { recursive: true, force: true });
  }
});

test('motion graphics turns a scene description into a reusable scene image task', async () => {
  const outputDir = await mkdtemp(join(os.tmpdir(), 'motion-graphics-scene-image-'));
  const image = Buffer.alloc(512);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(image);
  await writeFile(join(outputDir, 'scene-1.png'), image);

  try {
    const plan = {
      title: 'Inside a Ballpoint Pen',
      scenes: [{
        sceneDescription: 'Macro view of the ballpoint pen tip and its rolling metal ball.',
      }],
    };
    const result = await populatePlanMediaAssets({
      apiKey: 'not-used-for-completed-assets',
      plan,
      outputDir,
      baseUrl: '/generated/pen-explainer',
      templateStyle: 'motion-graphics',
    });

    assert.equal(result.stats.totalImageTargets, 1);
    assert.equal(plan.scenes[0].imageUrl, '/generated/pen-explainer/scene-1.png');
    assert.match(plan.scenes[0].imagePrompt, /rolling metal ball/);
  } finally {
    await rm(outputDir, { recursive: true, force: true });
  }
});

test('capped hybrid selects three evenly spaced key images and reuses them across all scenes', async () => {
  const outputDir = await mkdtemp(join(os.tmpdir(), 'motion-graphics-capped-images-'));
  const image = Buffer.alloc(512);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(image);
  await Promise.all([1, 3, 5].map((sceneNumber) =>
    writeFile(join(outputDir, `scene-${sceneNumber}.png`), image)
  ));

  try {
    const plan = {
      title: 'How a pump works',
      scenes: Array.from({ length: 5 }, (_, index) => ({
        sceneDescription: `Realistic visual for pump stage ${index + 1}.`,
        narrationCue: `Explain pump stage ${index + 1}.`,
      })),
    };
    const result = await populatePlanMediaAssets({
      apiKey: 'not-used-for-completed-assets',
      plan,
      outputDir,
      baseUrl: '/generated/capped-hybrid',
      templateStyle: 'motion-graphics',
      maxSceneImages: 3,
    });

    assert.equal(result.stats.totalImageTargets, 3);
    assert.equal(result.stats.reusedSceneImages, 2);
    assert.deepEqual(
      plan.scenes.map((scene) => scene.imageUrl),
      [
        '/generated/capped-hybrid/scene-1.png',
        '/generated/capped-hybrid/scene-1.png',
        '/generated/capped-hybrid/scene-3.png',
        '/generated/capped-hybrid/scene-3.png',
        '/generated/capped-hybrid/scene-5.png',
      ]
    );
  } finally {
    await rm(outputDir, { recursive: true, force: true });
  }
});

test('Cloudflare FLUX generates JPEG scene art without a Gemini image key', async () => {
  const outputDir = await mkdtemp(join(os.tmpdir(), 'cloudflare-flux-image-'));
  const image = Buffer.alloc(512);
  image.set([0xff, 0xd8, 0xff]);
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options });
    return {
      ok: true,
      headers: { get: () => 'application/json' },
      json: async () => ({ result: { image: image.toString('base64') } }),
    };
  };

  try {
    const plan = {
      title: 'Inside a ballpoint pen',
      scenes: [{
        sceneDescription: 'Macro product photograph of a ballpoint pen tip.',
      }],
    };
    const result = await populatePlanMediaAssets({
      apiKey: '',
      plan,
      outputDir,
      baseUrl: '/generated/cloudflare-test',
      templateStyle: 'motion-graphics',
      imageProvider: 'cloudflare',
      cloudflareAccountId: 'test-account',
      cloudflareApiToken: 'test-token',
      maxSceneImages: 1,
    });

    assert.equal(result.stats.imagesGenerated, 1);
    assert.equal(requests.length, 1);
    assert.match(requests[0].url, /api\.cloudflare\.com\/client\/v4\/accounts\/test-account\/ai\/run\/@cf\/black-forest-labs\/flux-1-schnell$/);
    assert.equal(requests[0].options.headers.Authorization, 'Bearer test-token');
    assert.match(plan.scenes[0].imageUrl, /scene-1\.jpg$/);
    assert.deepEqual(await readFile(join(outputDir, 'scene-1.jpg')), image);
  } finally {
    globalThis.fetch = originalFetch;
    await rm(outputDir, { recursive: true, force: true });
  }
});

test('Cloudflare creates a separate image for every planned short scene', async () => {
  const outputDir = await mkdtemp(join(os.tmpdir(), 'cloudflare-scene-images-'));
  const image = Buffer.alloc(512);
  image.set([0xff, 0xd8, 0xff]);
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url) => {
    requests.push(url);
    return {
      ok: true,
      headers: { get: () => 'application/json' },
      json: async () => ({ result: { image: image.toString('base64') } }),
    };
  };

  try {
    const plan = {
      title: 'Inside a ballpoint pen',
      scenes: Array.from({ length: 4 }, (_, index) => ({
        sceneDescription: `Show a different pen component, beat ${index + 1}.`,
        imagePrompt: `Specific ballpoint pen component, beat ${index + 1}.`,
      })),
    };
    const result = await populatePlanMediaAssets({
      apiKey: '',
      plan,
      outputDir,
      baseUrl: '/generated/cloudflare-scenes',
      templateStyle: 'motion-graphics',
      imageProvider: 'cloudflare',
      cloudflareAccountId: 'test-account',
      cloudflareApiToken: 'test-token',
      maxSceneImages: plan.scenes.length,
    });

    assert.equal(result.stats.imagesGenerated, 4);
    assert.equal(requests.length, 4);
    assert.deepEqual(
      plan.scenes.map((scene) => scene.imageUrl),
      [1, 2, 3, 4].map((sceneNumber) => `/generated/cloudflare-scenes/scene-${sceneNumber}.jpg`)
    );
    assert.equal(new Set(plan.scenes.map((scene) => scene.imageUrl)).size, 4);
  } finally {
    globalThis.fetch = originalFetch;
    await rm(outputDir, { recursive: true, force: true });
  }
});

test('motion graphics generate one scene image and skip competing element artwork', async () => {
  const outputDir = await mkdtemp(join(os.tmpdir(), 'motion-graphics-single-visual-'));
  const image = Buffer.alloc(512);
  image.set([0xff, 0xd8, 0xff]);
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options });
    return {
      ok: true,
      headers: { get: () => 'application/json' },
      json: async () => ({ result: { image: image.toString('base64') } }),
    };
  };

  try {
    const plan = {
      title: 'Inside a ballpoint pen',
      scenes: [{
        sceneDescription: 'A close view of the metal ball at the pen tip.',
        imagePrompt: 'A close product view of a single ballpoint pen tip.',
        elements: [
          { type: 'split-showcase', imagePrompt: 'A separate macro image of a metal pen tip.' },
          {
            type: 'floating-cards',
            cards: [{ title: 'Ink', imagePrompt: 'A separate image of blue ink.' }],
          },
          {
            type: 'bubble-cluster',
            bubbles: [{ imagePrompt: 'A separate image of a pocket clip.' }],
          },
        ],
      }],
    };
    const result = await populatePlanMediaAssets({
      apiKey: '',
      plan,
      outputDir,
      baseUrl: '/generated/single-visual',
      templateStyle: 'motion-graphics',
      imageProvider: 'cloudflare',
      cloudflareAccountId: 'test-account',
      cloudflareApiToken: 'test-token',
    });

    assert.equal(result.stats.totalImageTargets, 1);
    assert.equal(result.stats.imagesGenerated, 1);
    assert.equal(requests.length, 1);
    assert.match(JSON.parse(requests[0].options.body).prompt, /same film as the other cuts/);
    assert.equal(plan.scenes[0].imageUrl, '/generated/single-visual/scene-1.jpg');
    assert.equal(plan.scenes[0].elements[0].imageUrl, undefined);
    assert.equal(plan.scenes[0].elements[1].cards[0].imageUrl, undefined);
    assert.equal(plan.scenes[0].elements[2].bubbles[0].imageUrl, undefined);
  } finally {
    globalThis.fetch = originalFetch;
    await rm(outputDir, { recursive: true, force: true });
  }
});

test('scene character descriptions do not trigger a separate avatar-sheet image request', async () => {
  const outputDir = await mkdtemp(join(os.tmpdir(), 'story-mode-no-avatar-sheet-'));
  const imagePath = join(outputDir, 'scene-1.png');
  const image = Buffer.alloc(512);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(image);
  await writeFile(imagePath, image);

  try {
    const plan = {
      title: 'A story about a lost letter',
      visualDirection: {},
      recurringCharacters: [{
        name: 'Mara',
        visualDescription: 'Short dark curls and an ochre jacket.',
      }],
      scenes: [{
        imagePrompt: 'A rain-soaked letter caught in a street grate.',
        characters: ['Mara'],
        mediaType: 'image',
      }],
    };
    const result = await populatePlanMediaAssets({
      apiKey: 'not-used-for-completed-assets',
      plan,
      outputDir,
      baseUrl: '/generated/no-avatar-sheet',
      templateStyle: 'story-mode',
    });

    assert.equal(result.stats.totalImageTargets, 1);
    assert.equal(result.stats.imagesGenerated, 1);
    assert.equal(plan.scenes[0].imageUrl, '/generated/no-avatar-sheet/scene-1.png');
    assert.equal(await readFile(join(outputDir, 'character-reference.png')).then(() => true, () => false), false);
  } finally {
    await rm(outputDir, { recursive: true, force: true });
  }
});


test('generateHybridSceneImage falls back seamlessly between Gemini and Cloudflare when one fails', async () => {
  const fromGeminiFailure = await generateHybridSceneImage({
    preferredProvider: 'gemini',
    generateGemini: async () => {
      throw new Error('429 RESOURCE_EXHAUSTED');
    },
    generateCloudflare: async () => ({ outputPath: '/tmp/cf.jpg', base64: 'cf' }),
  });
  assert.equal(fromGeminiFailure.provider, 'cloudflare');
  assert.equal(fromGeminiFailure.outputPath, '/tmp/cf.jpg');

  const fromCloudflareFailure = await generateHybridSceneImage({
    preferredProvider: 'cloudflare',
    generateGemini: async () => ({ outputPath: '/tmp/gem.png', base64: 'gem' }),
    generateCloudflare: async () => {
      throw new Error('429 daily limit');
    },
  });
  assert.equal(fromCloudflareFailure.provider, 'gemini');
  assert.equal(fromCloudflareFailure.outputPath, '/tmp/gem.png');
});

test('hybrid image mode uses Cloudflare FLUX when Gemini key is omitted or exhausted', async () => {
  const outputDir = await mkdtemp(join(os.tmpdir(), 'hybrid-image-fallback-'));
  const jpegBytes = Buffer.alloc(512);
  jpegBytes.set([0xff, 0xd8, 0xff]);
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes('api.cloudflare.com')) {
      return {
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => ({ result: { image: jpegBytes.toString('base64') } }),
      };
    }
    return new Response(JSON.stringify({ error: { message: '429 quota exceeded' } }), {
      status: 429,
      headers: { 'content-type': 'application/json' },
    });
  };

  try {
    const plan = {
      title: 'Hybrid Fallback Test',
      scenes: [
        { sceneDescription: 'Scene 1 cobblestone street.' },
        { sceneDescription: 'Scene 2 warm cafe interior.' },
        { sceneDescription: 'Scene 3 twilight bridge view.' },
      ],
    };
    const result = await populatePlanMediaAssets({
      apiKey: 'mock-gemini-key-at-quota',
      plan,
      outputDir,
      baseUrl: '/generated/hybrid-test',
      templateStyle: 'motion-graphics',
      imageProvider: 'hybrid',
      hybridGeminiImageCount: 2,
      cloudflareAccountId: 'test-account',
      cloudflareApiToken: 'test-token',
      maxSceneImages: 3,
    });

    assert.equal(result.stats.imagesGenerated, 3);
    assert.equal(result.stats.cloudflareImagesGenerated, 3);
    assert.equal(result.stats.geminiImagesGenerated, 0);
    assert.ok(plan.scenes.every((scene) => /scene-\d+\.jpg$/.test(scene.imageUrl)));
  } finally {
    globalThis.fetch = originalFetch;
    await rm(outputDir, { recursive: true, force: true });
  }
});


test('scene image prompts place the concrete spoken subject before style instructions for FLUX', async () => {
  const outputDir = await mkdtemp(join(os.tmpdir(), 'flux-subject-order-'));
  const jpegBytes = Buffer.alloc(512);
  jpegBytes.set([0xff, 0xd8, 0xff]);
  const originalFetch = globalThis.fetch;
  let capturedPrompt = '';
  globalThis.fetch = async (url, options) => {
    capturedPrompt = JSON.parse(options.body).prompt;
    return {
      ok: true,
      headers: { get: () => 'application/json' },
      json: async () => ({ result: { image: jpegBytes.toString('base64') } }),
    };
  };

  try {
    const plan = {
      title: 'Wallet Story',
      scenes: [{
        narrationCue: "but his wallet's always a little green too.",
        imagePrompt: 'Close-up of a worn brown leather wallet overflowing with green cash.',
        sceneDescription: 'Worn wallet overflowing with crisp dollar bills on a wooden table.',
      }],
    };
    await populatePlanMediaAssets({
      apiKey: '',
      plan,
      outputDir,
      baseUrl: '/generated/flux-subject-order',
      templateStyle: 'motion-graphics',
      imageProvider: 'cloudflare',
      cloudflareAccountId: 'test-account',
      cloudflareApiToken: 'test-token',
    });

    assert.ok(
      capturedPrompt.indexOf('wallet') >= 0 && capturedPrompt.indexOf('wallet') < 60,
      `Expected concrete subject near start of prompt, got: ${capturedPrompt}`
    );
    assert.match(capturedPrompt, /same film as the other cuts/);
  } finally {
    globalThis.fetch = originalFetch;
    await rm(outputDir, { recursive: true, force: true });
  }
});


test('populatePlanMediaAssets generates per-chapter scene images for long-form multi-chapter plans', async () => {
  const outputDir = await mkdtemp(join(os.tmpdir(), 'longform-chapters-media-'));
  const jpegBytes = Buffer.alloc(512);
  jpegBytes.set([0xff, 0xd8, 0xff]);
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    headers: { get: () => 'application/json' },
    json: async () => ({ result: { image: jpegBytes.toString('base64') } }),
  });

  try {
    const plan = {
      title: 'Long Documentary',
      scenes: [],
      chapters: [
        {
          chapterNumber: 1,
          title: 'Chapter 1',
          scenes: [
            { sceneDescription: 'Seed planted in dark soil.', imagePrompt: 'Close-up seed in soil.' },
            { sceneDescription: 'Morning mist over barn.', imagePrompt: 'Wide shot wooden barn in mist.' },
          ],
        },
        {
          chapterNumber: 2,
          title: 'Chapter 2',
          scenes: [
            { sceneDescription: 'Green shoots rising.', imagePrompt: 'Fresh green shoots in sunlight.' },
          ],
        },
      ],
    };

    const result = await populatePlanMediaAssets({
      apiKey: '',
      plan,
      outputDir,
      baseUrl: '/generated/longform-test',
      templateStyle: 'motion-graphics',
      imageProvider: 'cloudflare',
      cloudflareAccountId: 'test-account',
      cloudflareApiToken: 'test-token',
    });

    assert.equal(result.stats.imagesGenerated, 3);
    assert.match(plan.chapters[0].scenes[0].imageUrl, /ch-1-scene-1\.jpg$/);
    assert.match(plan.chapters[0].scenes[1].imageUrl, /ch-1-scene-2\.jpg$/);
    assert.match(plan.chapters[1].scenes[0].imageUrl, /ch-2-scene-1\.jpg$/);
  } finally {
    globalThis.fetch = originalFetch;
    await rm(outputDir, { recursive: true, force: true });
  }
});
