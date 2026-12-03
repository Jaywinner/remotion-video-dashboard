import { GoogleGenAI } from '@google/genai';
import { mkdir, readFile, writeFile } from 'fs/promises';
import { dirname, join } from 'path';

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
    return buffer.length > minimumBytes ? buffer : null;
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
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
  referenceImages = [],
}) {
  const client = new GoogleGenAI({ apiKey });
  const errors = [];

  // Path 1: Standard Gemini generateContent multimodal image generation (supports ref images & aspectRatio)
  for (const model of GENERATE_CONTENT_IMAGE_MODELS) {
    try {
      const parts = [{ text: prompt }];
      for (const ref of referenceImages) {
        if (ref?.data) {
          parts.push({
            inlineData: {
              mimeType: ref.mimeType || 'image/png',
              data: ref.data,
            },
          });
        }
      }

      const resp = await client.models.generateContent({
        model,
        config: {
          responseModalities: ['TEXT', 'IMAGE'],
          imageConfig: { aspectRatio },
        },
        contents: [{ role: 'user', parts }],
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
          await mkdir(dirname(outputPath), { recursive: true });
          await writeFile(outputPath, buffer);
          return { outputPath, buffer, base64: buffer.toString('base64'), model, path: 'generateContent' };
        }
      }
      errors.push(`${model}(generateContent): empty image payload`);
    } catch (err) {
      errors.push(`${model}(generateContent): ${err.message}`);
    }
  }

  // Path 2: Interactions API image generation (`response_modalities: ['image']`)
  const interactionParts = [{ type: 'text', text: prompt }];
  for (const ref of referenceImages) {
    if (ref?.data) {
      interactionParts.push({
        type: 'image',
        mime_type: ref.mimeType || 'image/png',
        data: ref.data,
      });
    }
  }
  const interactionInput = interactionParts.length === 1 ? prompt : interactionParts;

  for (const model of INTERACTION_IMAGE_MODELS) {
    try {
      const interaction = await client.interactions.create({
        model,
        input: interactionInput,
        response_modalities: ['image'],
        generation_config: {
          image_config: { aspect_ratio: aspectRatio },
        },
        store: false,
      });

      const buffer = await extractInteractionMedia(interaction, 'image', apiKey);
      if (buffer && buffer.length > 256) {
        await mkdir(dirname(outputPath), { recursive: true });
        await writeFile(outputPath, buffer);
        return { outputPath, buffer, base64: buffer.toString('base64'), model, path: 'interactions' };
      }
      errors.push(`${model}(interactions): empty image payload`);
    } catch (err) {
      errors.push(`${model}(interactions): ${err.message}`);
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
          await mkdir(dirname(outputPath), { recursive: true });
          await writeFile(outputPath, buffer);
          return { outputPath, buffer, base64: buffer.toString('base64'), model, path: 'generateImages' };
        }
      }
      errors.push(`${model}(generateImages): empty image payload`);
    } catch (err) {
      errors.push(`${model}(generateImages): ${err.message}`);
    }
  }

  const conciseErr = errors[0] || 'All image generation models failed';
  console.warn('Image generation exhausted all paths:', errors.slice(0, 4).join(' | '));
  throw new Error(conciseErr);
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
}) {
  const client = new GoogleGenAI({ apiKey });
  const clampedSec = Math.max(3, Math.min(8, Math.round(durationSec || 4)));
  const videoRatio = aspectRatio === '9:16' ? '9:16' : '16:9';

  const inputPayload = referenceImageBase64
    ? [
        { type: 'image', mime_type: 'image/png', data: referenceImageBase64 },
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
        await mkdir(dirname(outputPath), { recursive: true });
        await writeFile(outputPath, buffer);
        return { outputPath, model, sizeBytes: buffer.length };
      }
      errors.push(`${model}: empty video response`);
    } catch (err) {
      errors.push(`${model}: ${err.message}`);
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
  storyRenderMode = 'animated-video', // 'animated-video' | 'storyboard-images'
  onProgress,
  onAssetComplete,
}) {
  const stats = {
    imagesGenerated: 0,
    videosGenerated: 0,
    totalImageTargets: 0,
    totalVideoTargets: 0,
    errors: [],
  };

  if (!plan || !Array.isArray(plan.scenes) || plan.scenes.length === 0) {
    return { plan, stats };
  }

  await mkdir(outputDir, { recursive: true });

  const tasks = [];
  const visualDirection = plan.visualDirection || {};
  const artStylePrefix =
    templateStyle === 'story-mode'
      ? `${visualDirection.artStyle || 'Original 2D animated series look, bold expressive linework, flat cel colors, distinctive silhouettes, painterly backgrounds'}. Clean full-frame cinema shot with ZERO text, ZERO watermarks, ZERO speech bubbles inside the image. `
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

  plan.scenes.forEach((scene, sIdx) => {
    const scenePrompt =
      templateStyle === 'story-mode'
        ? scene.imagePrompt || scene.sceneDescription || scene.narrationCue || plan.title
        : scene.imagePrompt;

    if (scenePrompt) {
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
              .join(' | ')}. Match the private cast design reference when available; adapt pose, expression, and camera framing to this scene rather than copying the reference-sheet pose. `
          : '';
      const storyPrompt =
        templateStyle === 'story-mode'
          ? `Story beat ${sIdx + 1} of ${plan.scenes.length}; selected medium: ${scene.mediaType || 'image'}; shot type: ${scene.shotType || 'cinematic story coverage'}. ${sceneCharacterGuide}${scenePrompt} ${scene.sceneDescription || ''} ${scene.actingBeat ? `Acting beat: ${scene.actingBeat}.` : ''} ${scene.narrationCue ? `Voiceover or dialogue for this beat: ${scene.narrationCue}.` : ''} Create a unique, staged story composition with readable expressions, body language, meaningful props, and a specific environment. Use the requested shot size; close-ups and reaction shots are welcome when motivated. Never imitate an existing show's characters or designs. Do not repeat another beat's composition.`
          : scenePrompt;
      tasks.push({
        kind: 'scene',
        sceneIndex: sIdx,
        target: scene,
        field: 'imageUrl',
        prompt: `${artStylePrefix}${visualGuide}${sceneCharacterGuide}${storyPrompt}`,
        characterNames: sceneCharacterNames,
        aspectRatio,
        filename: `scene-${sIdx + 1}.png`,
      });
    }

    if (Array.isArray(scene.elements)) {
      scene.elements.forEach((el, eIdx) => {
        if (el.imagePrompt) {
          tasks.push({
            kind: 'element',
            sceneIndex: sIdx,
            target: el,
            field: 'imageUrl',
            prompt: `${artStylePrefix}${el.imagePrompt}`,
            aspectRatio: el.type === 'character-spotlight' || el.type === 'split-showcase' ? '1:1' : aspectRatio,
            filename: `el-${sIdx + 1}-${eIdx + 1}.png`,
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
                filename: `card-${sIdx + 1}-${eIdx + 1}-${cIdx + 1}.png`,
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
                filename: `bubble-${sIdx + 1}-${eIdx + 1}-${bIdx + 1}.png`,
              });
            }
          });
        }
      });
    }
  });

  const prioritizedTasks =
    templateStyle === 'story-mode'
      ? [...tasks.filter((task) => task.kind === 'scene'), ...tasks.filter((task) => task.kind !== 'scene')]
      : tasks;
  const cappedTasks = prioritizedTasks.slice(0, templateStyle === 'story-mode' ? 8 : 6);
  const hasCharacterReferences = templateStyle === 'story-mode' && recurringCharacters.length > 0;
  stats.totalImageTargets = cappedTasks.length + (hasCharacterReferences ? 1 : 0);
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

  let castReferenceBase64 = null;
  if (hasCharacterReferences) {
    const castDescription = recurringCharacters
      .map((character) => `${character.name}: ${character.visualDescription}`)
      .join('\n');
    const referencePrompt = `${visualDirection.artStyle || 'Original 2D animated series look, bold expressive linework, flat cel colors, and distinctive silhouettes'}. Create one private character-design reference sheet for this original story cast. Show each person full-body and clearly separated on a simple neutral background, with a small readable face/expression study beside their design. Keep distinctive face, hair, clothing, proportions, and silhouette consistent. Cast:\n${castDescription}\nThis sheet is for visual continuity only, not a finished video frame. No scene background, panels, labels, letters, logos, or text. Do not imitate any existing show or character design.`;
    const referencePath = join(outputDir, 'character-reference.png');
    try {
      const existingReference = await readExistingAsset(referencePath, 256);
      if (existingReference) {
        castReferenceBase64 = existingReference.toString('base64');
      } else {
        const reference = await generateSceneImage({
          apiKey,
          prompt: referencePrompt,
          aspectRatio: '1:1',
          outputPath: referencePath,
        });
        castReferenceBase64 = reference.base64;
      }
      stats.imagesGenerated++;
    } catch (err) {
      stats.errors.push(`character-reference.png: ${err.message}`);
      console.warn('Character reference generation note:', err.message);
    } finally {
      completedImages++;
      report('Creating recurring character design reference...');
    }
    if (onAssetComplete) await onAssetComplete();
  }

  // Generate unique scene keyframes, using the cast sheet only as a character reference.
  const IMG_BATCH_SIZE = 3;
  for (let i = 0; i < cappedTasks.length; i += IMG_BATCH_SIZE) {
    const batch = cappedTasks.slice(i, i + IMG_BATCH_SIZE);
    const results = await Promise.allSettled(
      batch.map(async (task) => {
        try {
          const outputPath = join(outputDir, task.filename);
          const existingImage = await readExistingAsset(outputPath, 256);
          let imageBase64;
          if (existingImage) {
            imageBase64 = existingImage.toString('base64');
          } else {
            const res = await generateSceneImage({
              apiKey,
              prompt: task.prompt,
              aspectRatio: task.aspectRatio,
              outputPath,
              referenceImages:
                task.kind === 'scene' &&
                task.characterNames?.length > 0 &&
                castReferenceBase64
                  ? [{ data: castReferenceBase64, mimeType: 'image/png' }]
                  : [],
            });
            imageBase64 = res.base64;
          }
          task.target[task.field] = `${baseUrl}/${task.filename}`;
          if (task.kind === 'scene') {
            sceneBase64ByIndex.set(task.sceneIndex, imageBase64);
          }
          stats.imagesGenerated++;
        } catch (err) {
          stats.errors.push(`${task.filename}: ${err.message}`);
          console.warn(`Asset generation note (${task.filename}):`, err.message);
        } finally {
          completedImages++;
          report(`Generating story scene assets (${completedImages}/${stats.totalImageTargets})...`);
        }
        if (onAssetComplete) await onAssetComplete();
      })
    );
    const checkpointFailure = results.find((result) => result.status === 'rejected');
    if (checkpointFailure) throw checkpointFailure.reason;
  }

  // Generate moving clips only for beats the director selected for video or animation.
  if (wantOmniVideo && stats.totalVideoTargets > 0) {
    const videoTargets = videoTasks;
    let completedVideos = 0;

    report(
      `Generating selected story video and animation clips (0/${videoTargets.length})...`,
      0
    );

    const VIDEO_BATCH_SIZE = 2;
    for (let i = 0; i < videoTargets.length; i += VIDEO_BATCH_SIZE) {
      const batch = videoTargets.slice(i, i + VIDEO_BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map(async (task) => {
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
              await generateSceneVideo({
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
              });
            }
            scene.videoUrl = `${baseUrl}/${videoFilename}`;
            stats.videosGenerated++;
          } catch (err) {
            stats.errors.push(`${videoFilename} (Omni): ${err.message}`);
            console.warn(`Omni video clip skipped (${videoFilename}):`, err.message);
          } finally {
            completedVideos++;
            report(
              `Generated ${stats.videosGenerated}/${videoTargets.length} selected story clips...`,
              completedVideos
            );
          }
          if (onAssetComplete) await onAssetComplete();
        })
      );
      const checkpointFailure = results.find((result) => result.status === 'rejected');
      if (checkpointFailure) throw checkpointFailure.reason;
    }
  }

  return { plan, stats };
}
