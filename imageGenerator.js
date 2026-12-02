import { GoogleGenAI } from '@google/genai';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';

const IMAGE_MODELS = [
  'gemini-3.1-flash-image',
  'gemini-nano-banana-2.1',
  'gemini-2.5-flash-image',
];

/**
 * Extract base64 image buffer cleanly across @google/genai response shapes.
 */
function extractImageBuffer(interaction) {
  if (!interaction) return null;

  if (interaction.output_image?.data) {
    return Buffer.from(interaction.output_image.data, 'base64');
  }

  if (Array.isArray(interaction.outputs)) {
    for (const out of interaction.outputs) {
      if (out?.type === 'image' && out?.data) {
        return Buffer.from(out.data, 'base64');
      }
    }
  }

  if (Array.isArray(interaction.steps)) {
    for (let i = interaction.steps.length - 1; i >= 0; i--) {
      const step = interaction.steps[i];
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        const imgBlock = step.content.find((c) => c?.type === 'image' && c?.data);
        if (imgBlock) {
          return Buffer.from(imgBlock.data, 'base64');
        }
      }
    }
  }

  return null;
}

/**
 * Generate a single scene or character image using Gemini Image Generation.
 * Supports passing reference images (base64 + mimeType) for multi-scene character consistency.
 */
export async function generateSceneImage({
  apiKey,
  prompt,
  aspectRatio = '16:9',
  outputPath,
  referenceImages = [],
}) {
  const client = new GoogleGenAI({ apiKey });

  const contentParts = [{ type: 'text', text: prompt }];
  for (const ref of referenceImages) {
    if (ref?.data) {
      contentParts.push({
        type: 'image',
        mime_type: ref.mimeType || 'image/png',
        data: ref.data,
      });
    }
  }

  const inputPayload = contentParts.length === 1 ? prompt : contentParts;

  let lastErr = null;
  for (const model of IMAGE_MODELS) {
    try {
      const interaction = await client.interactions.create({
        model,
        input: inputPayload,
        response_format: {
          type: 'image',
          aspect_ratio: aspectRatio,
          image_size: '1K',
        },
        store: false,
      });

      const buffer = extractImageBuffer(interaction);
      if (!buffer || buffer.length < 256) {
        throw new Error(`Model ${model} returned empty image data`);
      }

      await mkdir(join(outputPath, '..'), { recursive: true });
      await writeFile(outputPath, buffer);
      return {
        outputPath,
        buffer,
        base64: buffer.toString('base64'),
        model,
      };
    } catch (err) {
      lastErr = err;
      console.warn(`Image generation model ${model} note:`, err.message);
    }
  }

  throw lastErr || new Error('All image generation models failed');
}

/**
 * Generates and attaches AI imagery & consistent Story Mode frames across a plan.
 * Runs Scene 1 first to lock character/art anchor in Story Mode, then batches remaining assets cleanly.
 */
export async function populatePlanMediaAssets({
  apiKey,
  plan,
  outputDir,
  baseUrl,
  aspectRatio = '16:9',
  templateStyle = 'motion-graphics',
  onProgress,
}) {
  if (!plan || !Array.isArray(plan.scenes) || plan.scenes.length === 0) {
    return plan;
  }

  await mkdir(outputDir, { recursive: true });

  const tasks = [];
  const artStylePrefix =
    templateStyle === 'story-mode'
      ? `${plan.characterBible?.artStyle || 'Pixar and Disney 3D animated short film aesthetic, expressive faces, soft volumetric cinema lighting, ultra-detailed 3D render, shallow depth of field'}. ZERO text, ZERO watermarks, ZERO captions inside the image. `
      : 'Clean modern editorial visual, crisp studio lighting, high contrast, ZERO embedded text or watermarks. ';

  const charGuide =
    templateStyle === 'story-mode' && plan.characterBible?.characters?.length
      ? `Recurring Characters: ${plan.characterBible.characters
          .map((c) => `${c.name}: ${c.visualDescription}`)
          .join(' | ')}. `
      : '';

  plan.scenes.forEach((scene, sIdx) => {
    // 1. Full-scene Story Mode frame (or scene backdrop imagePrompt)
    if (scene.imagePrompt) {
      tasks.push({
        kind: 'scene',
        sceneIndex: sIdx,
        target: scene,
        field: 'imageUrl',
        prompt: `${artStylePrefix}${charGuide}${scene.imagePrompt}`,
        aspectRatio,
        filename: `scene-${sIdx + 1}.png`,
        isAnchor: sIdx === 0 && templateStyle === 'story-mode',
      });
    }

    // 2. Element-level images/characters (Motion Graphics split-showcase, floating-cards, bubbles, character-spotlight)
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

  // Cap max generated images per job cleanly for speed (Story Mode up to 8 scenes, Motion Graphics up to 6 feature images)
  const cappedTasks = tasks.slice(0, templateStyle === 'story-mode' ? 8 : 6);
  if (cappedTasks.length === 0) return plan;

  let completed = 0;
  let anchorRef = null;

  const report = (msg) => {
    if (onProgress) onProgress({ completed, total: cappedTasks.length, message: msg });
  };

  // In Story Mode, generate the anchor image first so characters match across all remaining scenes!
  const anchorTask = cappedTasks.find((t) => t.isAnchor);
  const remainingTasks = cappedTasks.filter((t) => t !== anchorTask);

  if (anchorTask) {
    report(`Generating lead character & world anchor scene (1/${cappedTasks.length})...`);
    try {
      const res = await generateSceneImage({
        apiKey,
        prompt: anchorTask.prompt,
        aspectRatio: anchorTask.aspectRatio,
        outputPath: join(outputDir, anchorTask.filename),
      });
      anchorTask.target[anchorTask.field] = `${baseUrl}/${anchorTask.filename}`;
      anchorRef = { data: res.base64, mimeType: 'image/png' };
    } catch (err) {
      console.warn('Anchor image generation skipped:', err.message);
    }
    completed++;
    report(`Generated lead story scene (${completed}/${cappedTasks.length})`);
  }

  // Generate remaining scenes/assets in controlled concurrency batches of 3
  const BATCH_SIZE = 3;
  for (let i = 0; i < remainingTasks.length; i += BATCH_SIZE) {
    const batch = remainingTasks.slice(i, i + BATCH_SIZE);
    await Promise.allSettled(
      batch.map(async (task) => {
        try {
          const refPrompt = anchorRef && templateStyle === 'story-mode'
            ? `Maintain strict visual continuity and character design from the reference image. ${task.prompt}`
            : task.prompt;
          await generateSceneImage({
            apiKey,
            prompt: refPrompt,
            aspectRatio: task.aspectRatio,
            outputPath: join(outputDir, task.filename),
            referenceImages: anchorRef && templateStyle === 'story-mode' ? [anchorRef] : [],
          });
          task.target[task.field] = `${baseUrl}/${task.filename}`;
        } catch (err) {
          console.warn(`Asset generation note (${task.filename}):`, err.message);
        } finally {
          completed++;
          report(`Generating AI visuals & characters (${completed}/${cappedTasks.length})...`);
        }
      })
    );
  }

  return plan;
}
