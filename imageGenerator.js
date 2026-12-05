import { GoogleGenAI } from '@google/genai';
import { mkdir, readFile, rename, unlink, writeFile } from 'fs/promises';
import { dirname, join } from 'path';
import { randomUUID } from 'crypto';

const INTERACTION_IMAGE_MODELS = [
  'gemini-3.1-flash-image',
  'gemini-2.5-flash-image',
  'gemini-3-pro-image',
  'gemini-nano-banana-2.1',
];

const GENERATE_CONTENT_IMAGE_MODELS = [
  'gemini-2.5-flash-image',
  'gemini-3.1-flash-image',
  'gemini-3-pro-image',
];

const IMAGEN_MODELS = [
  'imagen-4.0-generate-001',
  'imagen-3.0-generate-002',
];

const OMNI_VIDEO_MODELS = [
  'gemini-omni-1.2-flash',
  'gemini-omni-1.1-flash',
];

async function readExistingAsset(path, minimumBytes) {
  try {
    const buffer = await readFile(path);
    if (buffer.length <= minimumBytes) return null;

    const extension = path.slice(path.lastIndexOf('.')).toLowerCase();
    const isPng = buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const isWebp =
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP';
    const isMp4 = buffer.toString('ascii', 4, 8) === 'ftyp';

    if (extension === '.mp4') return isMp4 ? buffer : null;
    if (extension === '.png') return isPng || isJpeg || isWebp ? buffer : null;
    if (extension === '.jpg' || extension === '.jpeg') return isJpeg ? buffer : null;
    return buffer;
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

async function writeAssetAtomically(outputPath, buffer) {
  await mkdir(dirname(outputPath), { recursive: true });
  const tempPath = `${outputPath}.${randomUUID()}.tmp`;
  try {
    await writeFile(tempPath, buffer);
    await rename(tempPath, outputPath);
  } catch (err) {
    try {
      await unlink(tempPath);
    } catch (cleanupError) {
      if (cleanupError.code !== 'ENOENT') {
        console.warn(`Could not remove incomplete asset ${tempPath}:`, cleanupError.message);
      }
    }
    throw err;
  }
}

function isProviderLimitError(err) {
  const status = err?.status || err?.statusCode || err?.response?.status;
  const message = String(err?.message || err || '').toLowerCase();
  return (
    [401, 403, 429].includes(Number(status)) ||
    /\b401\b|\b403\b|\b429\b|permission.?denied|unauthenticated|rate.?limit|quota exceeded|resource.?exhausted|daily limit/.test(message)
  );
}

export async function generateHybridSceneImage({
  preferredProvider,
  generateGemini,
  generateCloudflare,
}) {
  const generators = {
    gemini: generateGemini,
    cloudflare: generateCloudflare,
  };
  const fallbackProvider = preferredProvider === 'gemini' ? 'cloudflare' : 'gemini';
  let primaryError;

  try {
    return {
      ...(await generators[preferredProvider]()),
      provider: preferredProvider,
    };
  } catch (err) {
    primaryError = err;
  }

  try {
    return {
      ...(await generators[fallbackProvider]()),
      provider: fallbackProvider,
    };
  } catch (fallbackError) {
    throw new Error(
      `${preferredProvider} image failed: ${primaryError.message}; ${fallbackProvider} fallback failed: ${fallbackError.message}`
    );
  }
}

/**
 * Download an asset from a Gemini URI if inline base64 data wasn't embedded directly.
 */
async function fetchMediaBufferFromUri(uri, apiKey) {
  if (!uri) return null;
  const headers = apiKey ? { 'x-goog-api-key': apiKey } : {};
  const res = await fetch(uri, {
    headers,
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) {
    throw new Error(`URI media download HTTP ${res.status}`);
  }
  const arr = await res.arrayBuffer();
  return Buffer.from(arr);
}

/**
 * Extract image bytes or downloadable URI from an Interactions API response.
 */
async function extractInteractionMedia(interaction, mediaType, apiKey) {
  if (!interaction) return null;

  if (mediaType === 'image' && interaction.output_image?.data) {
    return Buffer.from(interaction.output_image.data, 'base64');
  }
  if (mediaType === 'video' && interaction.output_video?.data) {
    return Buffer.from(interaction.output_video.data, 'base64');
  }

  const candidateBlocks = [];
  if (Array.isArray(interaction.outputs)) {
    for (const out of interaction.outputs) {
      if (out?.type === mediaType) candidateBlocks.push(out);
    }
  }
  if (Array.isArray(interaction.steps)) {
    for (let i = interaction.steps.length - 1; i >= 0; i--) {
      const step = interaction.steps[i];
      if (Array.isArray(step?.content)) {
        for (const c of step.content) {
          if (c?.type === mediaType) candidateBlocks.push(c);
        }
      }
    }
  }

  for (const block of candidateBlocks) {
    if (block.data) {
      return Buffer.from(block.data, 'base64');
    }
    if (block.uri) {
      const buf = await fetchMediaBufferFromUri(block.uri, apiKey);
      if (buf && buf.length > 256) return buf;
    }
  }

  return null;
}

/**
 * Generate a single scene or character image using multiple Gemini SDK paths
 * (`models.generateContent`, `interactions.create`, and `models.generateImages` fallback).
 */
export async function generateSceneImage({
  apiKey,
  prompt,
  aspectRatio = '16:9',
  outputPath,
}) {
  const client = new GoogleGenAI({ apiKey });
  const errors = [];

  // Path 1: Standard Gemini generateContent multimodal image generation.
  for (const model of GENERATE_CONTENT_IMAGE_MODELS) {
    try {
      const resp = await client.models.generateContent({
        model,
        config: {
          responseModalities: ['TEXT', 'IMAGE'],
          imageConfig: { aspectRatio },
        },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
      });

      let base64Data = resp?.data || null;
      if (!base64Data && Array.isArray(resp?.candidates)) {
        for (const cand of resp.candidates) {
          const imgPart = cand?.content?.parts?.find((p) => p?.inlineData?.data);
          if (imgPart?.inlineData?.data) {
            base64Data = imgPart.inlineData.data;
            break;
          }
        }
      }

      if (base64Data) {
        const buffer = Buffer.from(base64Data, 'base64');
        if (buffer.length > 256) {
          await writeAssetAtomically(outputPath, buffer);
          return { outputPath, buffer, base64: buffer.toString('base64'), model, path: 'generateContent' };
        }
      }
      errors.push(`${model}(generateContent): empty image payload`);
    } catch (err) {
      errors.push(`${model}(generateContent): ${err.message}`);
      if (isProviderLimitError(err)) throw new Error(errors[errors.length - 1]);
    }
  }

  // Path 2: Interactions API image generation (`response_modalities: ['image']`)
  for (const model of INTERACTION_IMAGE_MODELS) {
    try {
      const interaction = await client.interactions.create({
        model,
        input: prompt,
        response_modalities: ['image'],
        generation_config: {
          image_config: { aspect_ratio: aspectRatio },
        },
        store: false,
      });

      const buffer = await extractInteractionMedia(interaction, 'image', apiKey);
      if (buffer && buffer.length > 256) {
        await writeAssetAtomically(outputPath, buffer);
        return { outputPath, buffer, base64: buffer.toString('base64'), model, path: 'interactions' };
      }
      errors.push(`${model}(interactions): empty image payload`);
    } catch (err) {
      errors.push(`${model}(interactions): ${err.message}`);
      if (isProviderLimitError(err)) throw new Error(errors[errors.length - 1]);
    }
  }

  // Path 3: Dedicated Imagen model fallback (text-to-image, works even when Gemini multimodal image tier differs)
  for (const model of IMAGEN_MODELS) {
    try {
      const resp = await client.models.generateImages({
        model,
        prompt,
        config: {
          numberOfImages: 1,
          aspectRatio,
        },
      });
      const b64 = resp?.generatedImages?.[0]?.image?.imageBytes;
      if (b64) {
        const buffer = Buffer.from(b64, 'base64');
        if (buffer.length > 256) {
          await writeAssetAtomically(outputPath, buffer);
          return { outputPath, buffer, base64: buffer.toString('base64'), model, path: 'generateImages' };
        }
      }
      errors.push(`${model}(generateImages): empty image payload`);
    } catch (err) {
      errors.push(`${model}(generateImages): ${err.message}`);
      if (isProviderLimitError(err)) throw new Error(errors[errors.length - 1]);
    }
  }

  const conciseErr = errors[0] || 'All image generation models failed';
  console.warn('Image generation exhausted all paths:', errors.slice(0, 4).join(' | '));
  throw new Error(conciseErr);
}

export async function generateCloudflareSceneImage({
  accountId,
  apiToken,
  prompt,
  aspectRatio = '16:9',
  outputPath,
}) {
  if (
    typeof accountId !== 'string' ||
    !accountId.trim() ||
    typeof apiToken !== 'string' ||
    !apiToken.trim()
  ) {
    throw new Error('Cloudflare Account ID and API token are required for FLUX image generation.');
  }

  const model = '@cf/black-forest-labs/flux-1-schnell';
  const framing = aspectRatio === '9:16'
    ? 'Compose for a vertical portrait video frame.'
    : 'Compose for a wide landscape video frame.';
  const fullPrompt = `${prompt} ${framing}`.trim();
  const boundedPrompt = fullPrompt.length <= 2048
    ? fullPrompt
    : `${fullPrompt.slice(0, 1020).trimEnd()} ... ${fullPrompt.slice(-1020).trimStart()}`;
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId.trim())}/ai/run/${model}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt: boundedPrompt, steps: 4 }),
      signal: AbortSignal.timeout(120000),
    }
  );

  if (!response.ok) {
    const detail = (await response.text()).slice(0, 300);
    throw new Error(`Cloudflare FLUX image request failed (HTTP ${response.status}): ${detail}`);
  }

  const contentType = response.headers.get('content-type') || '';
  let buffer;
  if (contentType.startsWith('image/')) {
    buffer = Buffer.from(await response.arrayBuffer());
  } else {
    const payload = await response.json();
    const encodedImage = payload?.result?.image || payload?.image;
    if (!encodedImage) {
      const providerError = payload?.errors?.[0]?.message;
      throw new Error(providerError || 'Cloudflare FLUX returned no image data.');
    }
    buffer = Buffer.from(encodedImage.replace(/^data:image\/[^;]+;base64,/, ''), 'base64');
  }

  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (buffer.length <= 256 || !isJpeg) {
    throw new Error('Cloudflare FLUX returned an invalid JPEG image.');
  }

  await writeAssetAtomically(outputPath, buffer);
  return {
    outputPath,
    buffer,
    base64: buffer.toString('base64'),
    model,
    path: 'cloudflare-workers-ai',
  };
}

/**
 * Generate a short video or animation clip via Gemini Omni from its scene-specific keyframe.
 */
export async function generateSceneVideo({
  apiKey,
  prompt,
  aspectRatio = '9:16',
  durationSec = 4,
  outputPath,
  referenceImageBase64 = null,
  referenceImageMimeType = 'image/png',
}) {
  const client = new GoogleGenAI({ apiKey });
  const clampedSec = Math.max(3, Math.min(8, Math.round(durationSec || 4)));
  const videoRatio = aspectRatio === '9:16' ? '9:16' : '16:9';

  const inputPayload = referenceImageBase64
    ? [
        { type: 'image', mime_type: referenceImageMimeType, data: referenceImageBase64 },
        { type: 'text', text: prompt },
      ]
    : prompt;

  const errors = [];
  for (const model of OMNI_VIDEO_MODELS) {
    try {
      const interaction = await client.interactions.create({
        model,
        input: inputPayload,
        response_format: {
          type: 'video',
          aspect_ratio: videoRatio,
          resolution: '720p',
          duration: `${clampedSec}s`,
        },
        store: false,
      });

      const buffer = await extractInteractionMedia(interaction, 'video', apiKey);
      if (buffer && buffer.length > 1024) {
        await writeAssetAtomically(outputPath, buffer);
        return { outputPath, model, sizeBytes: buffer.length };
      }
      errors.push(`${model}: empty video response`);
    } catch (err) {
      errors.push(`${model}: ${err.message}`);
      if (isProviderLimitError(err)) throw new Error(errors[errors.length - 1]);
    }
  }

  throw new Error(errors[0] || 'Gemini Omni video generation unavailable');
}

/**
 * Generates scene keyframes and only the video/animation clips selected by the Story Mode plan.
 * Returns summary stats & actionable warnings so the UI never hides failed AI media calls.
 */
export async function populatePlanMediaAssets({
  apiKey,
  plan,
  outputDir,
  baseUrl,
  aspectRatio = '16:9',
  durationSeconds = 15,
  templateStyle = 'motion-graphics',
  imageProvider = 'gemini',
  cloudflareAccountId,
  cloudflareApiToken,
  hybridGeminiImageCount = 2,
  maxSceneImages,
  storyRenderMode = 'animated-video', // 'animated-video' | 'storyboard-images'
  onProgress,
  onAssetComplete,
}) {
  const stats = {
    imagesGenerated: 0,
    geminiImagesGenerated: 0,
    cloudflareImagesGenerated: 0,
    videosGenerated: 0,
    totalImageTargets: 0,
    totalVideoTargets: 0,
    reusedSceneImages: 0,
    errors: [],
  };

  const isLongformPlan = Array.isArray(plan?.chapters) && plan.chapters.length > 1;
  if (!plan || (!Array.isArray(plan.scenes) && !isLongformPlan)) {
    return { plan, stats };
  }
  if (!isLongformPlan && (!Array.isArray(plan.scenes) || plan.scenes.length === 0)) {
    return { plan, stats };
  }
  const hasGemini = typeof apiKey === 'string' && Boolean(apiKey.trim());
  const hasCloudflare =
    typeof cloudflareAccountId === 'string' &&
    Boolean(cloudflareAccountId.trim()) &&
    typeof cloudflareApiToken === 'string' &&
    Boolean(cloudflareApiToken.trim());

  if (imageProvider === 'cloudflare') {
    if (!hasCloudflare) {
      throw new Error('Cloudflare Account ID and API token are required for FLUX image generation.');
    }
  } else if (imageProvider === 'hybrid') {
    if (!hasCloudflare && !hasGemini) {
      throw new Error('Provide Gemini and/or Cloudflare credentials for hybrid image generation.');
    }
  } else if (imageProvider !== 'gemini') {
    throw new Error(`Unsupported image provider: ${imageProvider}`);
  } else if (!hasGemini) {
    throw new Error('Gemini API key is required for image generation.');
  }

  await mkdir(outputDir, { recursive: true });

  const tasks = [];
  const imageExtension = imageProvider === 'cloudflare' ? 'jpg' : 'png';
  const makeTaskFilename = (baseName) => `${baseName}.${imageExtension}`;
  const visualDirection = plan.visualDirection || {};
  const artStylePrefix =
    templateStyle === 'story-mode'
      ? `${visualDirection.artStyle || 'Original 2D cinematic illustration with expressive linework, tactile colors, distinctive environments and story objects, and painterly lighting'}. Clean full-frame cinema shot with ZERO text, ZERO watermarks, ZERO speech bubbles, and ZERO presenter, mascot, avatar, or isolated character portrait. `
      : Number.isInteger(maxSceneImages)
        ? 'Photorealistic cinematic documentary still, lifelike subject and materials, physically plausible proportions, natural directional lighting, realistic texture and depth of field, intentional composition with clear focal subject, ZERO embedded text, captions, logos, or watermarks. '
        : 'Clean modern editorial visual, crisp studio lighting, high contrast, ZERO embedded text or watermarks. ';

  const recurringCharacters = Array.isArray(plan.recurringCharacters)
    ? plan.recurringCharacters.filter(
        (character) =>
          character &&
          typeof character === 'object' &&
          typeof character.name === 'string' &&
          typeof character.visualDescription === 'string'
      )
        .slice(0, 4)
    : [];
  const motifGuide =
    templateStyle === 'story-mode' && Array.isArray(visualDirection.recurringMotifs) && visualDirection.recurringMotifs.length
      ? `Carry these visual motifs through relevant story beats without repeating the same shot: ${visualDirection.recurringMotifs.join(', ')}. `
      : '';
  const paletteGuide =
    templateStyle === 'story-mode' && Array.isArray(visualDirection.colorPalette) && visualDirection.colorPalette.length
      ? `Use this story color palette where appropriate: ${visualDirection.colorPalette.join(', ')}. `
      : '';
  const visualGuide = `${motifGuide}${paletteGuide}`;
  const sceneCompositionGuide = templateStyle === 'motion-graphics'
    ? `One full-frame scene image from the same film as the other cuts: keep the subject's material, color grade, and lighting consistent. Use one clear focal subject, leave quiet negative space at the upper-left for a short label and along the bottom for subtitles, and include no separate graphic, diagram, label, or text. `
    : '';

  if (isLongformPlan) {
    plan.chapters.forEach((chapter, cIdx) => {
      if (!Array.isArray(chapter?.scenes)) return;
      chapter.scenes.forEach((scene, sIdx) => {
        const scenePrompt =
          scene.imagePrompt ||
          [scene.sceneDescription, scene.narrationCue, chapter.title, plan.title]
            .filter((detail) => typeof detail === 'string' && detail.trim())
            .join('. ');
        if (!scenePrompt) return;
        scene.imagePrompt = scenePrompt;
        const compiledPrompt = `${scenePrompt}. ${artStylePrefix}${visualGuide}${sceneCompositionGuide}`;
        tasks.push({
          kind: 'scene',
          chapterIndex: cIdx,
          sceneIndex: cIdx * 10 + sIdx,
          target: scene,
          field: 'imageUrl',
          prompt: compiledPrompt,
          characterNames: Array.isArray(scene.characters) ? scene.characters : [],
          aspectRatio,
          filenameBase: `ch-${cIdx + 1}-scene-${sIdx + 1}`,
          filename: makeTaskFilename(`ch-${cIdx + 1}-scene-${sIdx + 1}`),
        });
      });
    });
  } else {
    plan.scenes.forEach((scene, sIdx) => {
    const scenePrompt =
      scene.imagePrompt ||
      [scene.sceneDescription, scene.narrationCue, plan.visualStoryboard, plan.title]
        .filter((detail) => typeof detail === 'string' && detail.trim())
        .join('. ');

    if (scenePrompt) {
      scene.imagePrompt = scenePrompt;
      const sceneCharacterNames = Array.isArray(scene.characters)
        ? scene.characters.filter((name) => typeof name === 'string')
        : [];
      const sceneCharacters = recurringCharacters.filter((character) =>
        sceneCharacterNames.includes(character.name) || sceneCharacterNames.includes(character.id)
      );
      const sceneCharacterGuide =
        sceneCharacters.length > 0
          ? `On-screen recurring cast: ${sceneCharacters
              .map((character) => `${character.name}: ${character.visualDescription}`)
              .join(' | ')}. Use these written appearance cues only to keep the character recognizable; show them participating in the specific event and environment, never as a presenter or portrait. `
          : '';
      const storyPrompt =
        templateStyle === 'story-mode'
          ? `Story beat ${sIdx + 1} of ${plan.scenes.length}; selected medium: ${scene.mediaType || 'image'}; shot type: ${scene.shotType || 'cinematic story coverage'}. ${sceneCharacterGuide}${scenePrompt} ${scene.sceneDescription || ''} ${scene.actingBeat ? `Acting beat: ${scene.actingBeat}.` : ''} ${scene.narrationCue ? `Voiceover or dialogue for this beat: ${scene.narrationCue}.` : ''} Make the story event, environment, and meaningful props the focus. Vary shot size and composition between beats; only use a close-up when the story requires it and keep its context visible. Never imitate an existing show's characters or designs. Do not create a talking-avatar slideshow, presenter shot, model sheet, or repeated portrait. Do not repeat another beat's composition.`
          : scenePrompt;
      // Put the concrete subject & spoken visual FIRST so FLUX/Gemini weight the exact mentioned object (e.g. wallet) before style cues.
      const compiledPrompt =
        templateStyle === 'story-mode'
          ? `${storyPrompt} Visual direction: ${artStylePrefix}${visualGuide}${sceneCharacterGuide}`
          : `${storyPrompt}. ${artStylePrefix}${visualGuide}${sceneCompositionGuide}${sceneCharacterGuide}`;
      tasks.push({
        kind: 'scene',
        sceneIndex: sIdx,
        target: scene,
        field: 'imageUrl',
        prompt: compiledPrompt,
        characterNames: sceneCharacterNames,
        aspectRatio,
        filenameBase: `scene-${sIdx + 1}`,
        filename: makeTaskFilename(`scene-${sIdx + 1}`),
      });
    }

    // Motion graphics use the full-frame scene image as the sole subject artwork.
    if (templateStyle !== 'motion-graphics' && Array.isArray(scene.elements)) {
      scene.elements.forEach((el, eIdx) => {
        if (el.imagePrompt) {
          tasks.push({
            kind: 'element',
            sceneIndex: sIdx,
            target: el,
            field: 'imageUrl',
            prompt: `${artStylePrefix}${el.imagePrompt}`,
            aspectRatio: el.type === 'character-spotlight' || el.type === 'split-showcase' ? '1:1' : aspectRatio,
            filenameBase: `el-${sIdx + 1}-${eIdx + 1}`,
            filename: makeTaskFilename(`el-${sIdx + 1}-${eIdx + 1}`),
          });
        }
        if (Array.isArray(el.cards)) {
          el.cards.forEach((card, cIdx) => {
            if (card.imagePrompt) {
              tasks.push({
                kind: 'card',
                sceneIndex: sIdx,
                target: card,
                field: 'imageUrl',
                prompt: `${artStylePrefix}${card.imagePrompt}`,
                aspectRatio: '4:3',
                filenameBase: `card-${sIdx + 1}-${eIdx + 1}-${cIdx + 1}`,
                filename: makeTaskFilename(`card-${sIdx + 1}-${eIdx + 1}-${cIdx + 1}`),
              });
            }
          });
        }
        if (Array.isArray(el.bubbles)) {
          el.bubbles.forEach((bubble, bIdx) => {
            if (bubble.imagePrompt) {
              tasks.push({
                kind: 'bubble',
                sceneIndex: sIdx,
                target: bubble,
                field: 'imageUrl',
                prompt: `${artStylePrefix}${bubble.imagePrompt}`,
                aspectRatio: '1:1',
                filenameBase: `bubble-${sIdx + 1}-${eIdx + 1}-${bIdx + 1}`,
                filename: makeTaskFilename(`bubble-${sIdx + 1}-${eIdx + 1}-${bIdx + 1}`),
              });
            }
          });
        }
      });
    }
  });
  }

  const prioritizedTasks = [
    ...tasks.filter((task) => task.kind === 'scene'),
    ...tasks.filter((task) => task.kind !== 'scene'),
  ];
  let cappedTasks;
  if (Number.isInteger(maxSceneImages)) {
    const sceneTasks = tasks.filter((task) => task.kind === 'scene');
    const selectedCount = Math.min(Math.max(0, maxSceneImages), sceneTasks.length);
    cappedTasks = Array.from({ length: selectedCount }, (_, index) => {
      const taskIndex = selectedCount === 1
        ? Math.floor((sceneTasks.length - 1) / 2)
        : Math.round(index * (sceneTasks.length - 1) / (selectedCount - 1));
      return sceneTasks[taskIndex];
    });
  } else {
    cappedTasks = prioritizedTasks.slice(
      0,
      isLongformPlan ? 60 : templateStyle === 'story-mode' ? 8 : 6
    );
  }
  stats.totalImageTargets = cappedTasks.length;
  if (stats.totalImageTargets === 0) return { plan, stats };

  let completedImages = 0;
  const sceneBase64ByIndex = new Map();

  const wantOmniVideo = templateStyle === 'story-mode' && storyRenderMode === 'animated-video';
  const sceneTasks = cappedTasks.filter((t) => t.kind === 'scene');
  const totalStoryRatio = plan.scenes.reduce((sum, scene) => sum + (Number(scene.durationRatio) || 1), 0);
  const videoTasks = sceneTasks.filter((task) =>
    task.target.mediaType === 'video' || task.target.mediaType === 'animation'
  );
  stats.totalVideoTargets = wantOmniVideo ? videoTasks.length : 0;
  const videoTasksBySceneIndex = new Map(
    videoTasks.map((task) => [task.sceneIndex, task])
  );
  const totalSteps = stats.totalImageTargets + stats.totalVideoTargets;

  const report = (msg, stepOffset = 0) => {
    if (onProgress) {
      onProgress({
        completed: completedImages + stepOffset,
        total: Math.max(1, totalSteps),
        message: msg,
      });
    }
  };

  const MAX_CONCURRENT_MEDIA_REQUESTS = 2;
  let providerLimitError = null;
  const unavailableHybridProviders = new Map();
  if (imageProvider === 'hybrid') {
    if (!hasGemini) unavailableHybridProviders.set('gemini', 'Gemini API key not set');
    if (!hasCloudflare) unavailableHybridProviders.set('cloudflare', 'Cloudflare credentials not set');
  }
  const hybridSceneTasks = cappedTasks.filter((task) => task.kind === 'scene');
  const requestedGeminiCount = Number.isFinite(Number(hybridGeminiImageCount))
    ? Math.max(0, Math.min(2, Number(hybridGeminiImageCount)))
    : 2;
  const geminiHybridSceneIndexes = new Set(
    hasGemini
      ? hybridSceneTasks
          .slice(0, requestedGeminiCount)
          .map((task) => task.sceneIndex)
      : []
  );
  let activeMediaRequests = 0;
  const mediaRequestWaiters = [];
  const withMediaRequestSlot = async (operation) => {
    if (activeMediaRequests >= MAX_CONCURRENT_MEDIA_REQUESTS) {
      await new Promise((resolve) => mediaRequestWaiters.push(resolve));
    } else {
      activeMediaRequests++;
    }

    try {
      return await operation();
    } finally {
      const next = mediaRequestWaiters.shift();
      if (next) next();
      else activeMediaRequests--;
    }
  };

  const generateProviderImage = async (provider, task) => {
    const unavailableReason = unavailableHybridProviders.get(provider);
    if (unavailableReason) throw new Error(unavailableReason);

    const filename = `${task.filenameBase}.${provider === 'cloudflare' ? 'jpg' : 'png'}`;
    const outputPath = join(outputDir, filename);
    try {
      const result = provider === 'cloudflare'
        ? await generateCloudflareSceneImage({
            accountId: cloudflareAccountId,
            apiToken: cloudflareApiToken,
            prompt: task.prompt,
            aspectRatio: task.aspectRatio,
            outputPath,
          })
        : await generateSceneImage({
            apiKey,
            prompt: task.prompt,
            aspectRatio: task.aspectRatio,
            outputPath,
          });
      return { ...result, filename };
    } catch (err) {
      if (imageProvider === 'hybrid' && isProviderLimitError(err)) {
        unavailableHybridProviders.set(provider, err.message);
      }
      throw err;
    }
  };

  const generateHybridImage = async (task) => {
    const preferredProvider =
      hasGemini && (!hasCloudflare || (task.kind === 'scene' && geminiHybridSceneIndexes.has(task.sceneIndex)))
        ? 'gemini'
        : 'cloudflare';
    return generateHybridSceneImage({
      preferredProvider,
      generateGemini: () => generateProviderImage('gemini', task),
      generateCloudflare: () => generateProviderImage('cloudflare', task),
    });
  };

  const VIDEO_BATCH_SIZE = 2;
  const activeVideoTasks = new Set();
  const videoSchedules = [];
  const scheduledVideoSceneIndexes = new Set();
  let completedVideos = 0;
  const generateVideoTask = async (task) => {
    if (providerLimitError) return;

    const scene = task.target;
    const videoFilename = `scene-${task.sceneIndex + 1}.mp4`;
    const videoPath = join(outputDir, videoFilename);
    let frameBase64 = sceneBase64ByIndex.get(task.sceneIndex) || null;
    if (!frameBase64 && scene.imageUrl) {
      try {
        const buf = await readFile(join(outputDir, task.filename));
        frameBase64 = buf.toString('base64');
      } catch {
        frameBase64 = null;
      }
    }

    const cameraCue = scene.decorations?.cameraMotion || 'slow cinematic camera push-in';
    const mediaStyleCue =
      scene.mediaType === 'animation'
        ? `Create a visibly animated 2D performance. Animation treatment: ${scene.animationStyle || 'expressive hand-drawn character acting with clean timing and cel-shaded color'}.`
        : 'Create a continuous 2D animated scene with natural character and environment motion.';
    const actingCue = Array.isArray(scene.characters) && scene.characters.length
      ? `On-screen characters: ${scene.characters.join(', ')}. Preserve their established designs and give them readable facial expressions, gestures, and body language. Treat the voiceover/dialogue excerpt as the acting cue; approximate natural mouth movement where a character is speaking, with reactions from other characters. `
      : '';
    const sceneCharacterGuide = recurringCharacters
      .filter((character) =>
        Array.isArray(scene.characters) &&
        (scene.characters.includes(character.name) || scene.characters.includes(character.id))
      )
      .map((character) => `${character.name}: ${character.visualDescription}`)
      .join(' | ');
    const sceneCastPrompt = sceneCharacterGuide
      ? `Character design cues: ${sceneCharacterGuide}. `
      : '';
    const referenceCue = frameBase64
      ? 'Use the attached keyframe to preserve the scene subjects, character designs, important objects, and visual direction while animating the requested event.'
      : 'Build the scene from the visual direction and show the requested event clearly.';
    const animPrompt = `${artStylePrefix}${visualGuide}${sceneCastPrompt}${mediaStyleCue} ${actingCue}${
      scene.motionPrompt || scene.sceneDescription || scene.imagePrompt || plan.title
    } ${scene.narrationCue ? `Voiceover/dialogue for this beat: ${scene.narrationCue}.` : ''} Show movement that advances this beat, not merely a camera move. Camera direction: ${cameraCue}. ${referenceCue} No cuts, subtitles, or watermarks.`;

    try {
      const existingVideo = await readExistingAsset(videoPath, 1024);
      if (!existingVideo) {
        await withMediaRequestSlot(() => {
          if (providerLimitError) throw providerLimitError;
          return generateSceneVideo({
            apiKey,
            prompt: animPrompt,
            aspectRatio,
            durationSec: Math.round(
              (Number(durationSeconds) || 15) *
                (Number(scene.durationRatio) || 1) /
                Math.max(1, totalStoryRatio)
            ),
            outputPath: videoPath,
            referenceImageBase64: frameBase64,
            referenceImageMimeType: task.filename?.endsWith('.jpg') ? 'image/jpeg' : 'image/png',
          });
        });
      }
      scene.videoUrl = `${baseUrl}/${videoFilename}`;
      stats.videosGenerated++;
    } catch (err) {
      stats.errors.push(`${videoFilename} (Omni): ${err.message}`);
      if (isProviderLimitError(err) && !providerLimitError) providerLimitError = err;
      console.warn(`Omni video clip skipped (${videoFilename}):`, err.message);
    } finally {
      completedVideos++;
      report(
        `Generated ${stats.videosGenerated}/${videoTasks.length} selected story clips...`,
        completedVideos
      );
    }
    if (onAssetComplete) await onAssetComplete();
  };
  const scheduleVideoTask = (task) => {
    scheduledVideoSceneIndexes.add(task.sceneIndex);
    const schedule = (async () => {
      while (activeVideoTasks.size >= VIDEO_BATCH_SIZE) {
        await Promise.race(activeVideoTasks);
      }
      const work = generateVideoTask(task);
      activeVideoTasks.add(work);
      try {
        await work;
      } finally {
        activeVideoTasks.delete(work);
      }
    })();
    videoSchedules.push(schedule);
    schedule.catch(() => {});
  };

  if (wantOmniVideo && stats.totalVideoTargets > 0) {
    report(
      `Generating selected story video and animation clips (0/${videoTasks.length})...`,
      0
    );
  }

  // Generate unique scene keyframes from each beat's own prompt.
  const IMG_BATCH_SIZE = 3;
  for (let i = 0; i < cappedTasks.length; i += IMG_BATCH_SIZE) {
    const batch = cappedTasks.slice(i, i + IMG_BATCH_SIZE);
    const results = await Promise.allSettled(
      batch.map(async (task) => {
        if (providerLimitError) return;

        try {
          let imageBase64;
          const preferredProvider =
            task.kind === 'scene' && geminiHybridSceneIndexes.has(task.sceneIndex)
              ? 'gemini'
              : 'cloudflare';
          const existingProviders = imageProvider === 'hybrid'
            ? [preferredProvider, preferredProvider === 'gemini' ? 'cloudflare' : 'gemini']
            : [imageProvider];
          let existingImage = null;
          for (const provider of existingProviders) {
            const filename = imageProvider === 'hybrid'
              ? `${task.filenameBase}.${provider === 'cloudflare' ? 'jpg' : 'png'}`
              : task.filename;
            existingImage = await readExistingAsset(join(outputDir, filename), 256);
            if (existingImage) {
              task.filename = filename;
              break;
            }
          }
          let resolvedAssetProvider = imageProvider === 'cloudflare' ? 'cloudflare' : 'gemini';
          if (existingImage) {
            imageBase64 = existingImage.toString('base64');
            resolvedAssetProvider = task.filename?.endsWith('.jpg') ? 'cloudflare' : 'gemini';
          } else {
            const imageRequest = async () => {
              if (providerLimitError) throw providerLimitError;
              if (imageProvider === 'hybrid') {
                const result = await generateHybridImage(task);
                task.filename = result.filename;
                return result;
              }
              return imageProvider === 'cloudflare'
                ? generateProviderImage('cloudflare', task)
                : generateProviderImage('gemini', task);
            };
            const res = await withMediaRequestSlot(imageRequest);
            imageBase64 = res.base64;
            resolvedAssetProvider = res.provider || (task.filename?.endsWith('.jpg') ? 'cloudflare' : 'gemini');
          }
          task.target[task.field] = `${baseUrl}/${task.filename}`;
          task.target.mediaProvider = resolvedAssetProvider;
          if (resolvedAssetProvider === 'cloudflare') {
            stats.cloudflareImagesGenerated++;
          } else {
            stats.geminiImagesGenerated++;
          }
          if (task.kind === 'scene') {
            sceneBase64ByIndex.set(task.sceneIndex, imageBase64);
          }
          stats.imagesGenerated++;
        } catch (err) {
          stats.errors.push(`${task.filename}: ${err.message}`);
          if (isProviderLimitError(err) && !providerLimitError) providerLimitError = err;
          console.warn(`Asset generation note (${task.filename}):`, err.message);
        } finally {
          completedImages++;
          report(`Generating scene image assets (${completedImages}/${stats.totalImageTargets})...`);
        }
        if (onAssetComplete) await onAssetComplete();
        if (
          wantOmniVideo &&
          task.kind === 'scene' &&
          videoTasksBySceneIndex.has(task.sceneIndex)
        ) {
          scheduleVideoTask(videoTasksBySceneIndex.get(task.sceneIndex));
        }
      })
    );
    const checkpointFailure = results.find((result) => result.status === 'rejected');
    if (checkpointFailure) throw checkpointFailure.reason;
    if (providerLimitError) {
      await Promise.all(videoSchedules);
      if (!Number.isInteger(maxSceneImages) || stats.imagesGenerated === 0) {
        throw providerLimitError;
      }
    }
  }

  // Start clips as soon as their own keyframes are ready, overlapping them with later image batches.
  if (wantOmniVideo && stats.totalVideoTargets > 0) {
    for (const task of videoTasks) {
      if (!scheduledVideoSceneIndexes.has(task.sceneIndex)) scheduleVideoTask(task);
    }
    await Promise.all(videoSchedules);
  }

  if (providerLimitError && (!Number.isInteger(maxSceneImages) || stats.imagesGenerated === 0)) {
    throw providerLimitError;
  }

  if (Number.isInteger(maxSceneImages)) {
    const scenesWithImages = plan.scenes
      .map((scene, index) => ({ scene, index }))
      .filter(({ scene }) => scene.imageUrl);
    if (scenesWithImages.length > 0) {
      plan.scenes.forEach((scene, index) => {
        if (scene.imageUrl) return;
        const nearest = scenesWithImages.reduce((best, candidate) =>
          Math.abs(candidate.index - index) < Math.abs(best.index - index) ? candidate : best
        );
        scene.imageUrl = nearest.scene.imageUrl;
        stats.reusedSceneImages += 1;
      });
    }
  }

  return { plan, stats };
}
