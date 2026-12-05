import assert from 'node:assert/strict';
import test from 'node:test';
import { getUnresolvedStorySceneNumbers, prepareStoryPlan } from './storyMode.js';

test('story voiceover is split into contiguous scene cues weighted by spoken words', () => {
  const voiceoverScript =
    'At dawn, the river was still. By noon, the bridge was gone. At dusk, the lights returned.';
  const plan = prepareStoryPlan({
    voiceoverScript,
    scenes: [{}, {}, {}],
  });

  assert.equal(
    plan.scenes.map((scene) => scene.narrationCue).join(' '),
    voiceoverScript
  );
  assert.deepEqual(
    plan.scenes.map((scene) => scene.durationRatio),
    plan.scenes.map((scene) => scene.narrationCue.split(/\s+/).length)
  );
});

test('story keeps one story-critical moving shot and defaults remaining beats to stills', () => {
  const plan = prepareStoryPlan({
    voiceoverScript: 'One two three four five six.',
    scenes: [
      { mediaType: 'animation', motionPrompt: 'A moving opening shot.' },
      { mediaType: 'image' },
      { mediaType: 'video', motionPrompt: 'The turning point unfolds.' },
      { mediaType: 'animation', motionPrompt: 'A moving ending.' },
      {},
    ],
  });

  assert.deepEqual(
    plan.scenes.map((scene) => scene.mediaType),
    ['image', 'image', 'video', 'image', 'image']
  );
  assert.equal(plan.scenes.filter((scene) => scene.mediaType !== 'image').length, 1);
});

test('legacy story plans use one moving beat near the story midpoint', () => {
  const plan = prepareStoryPlan({
    voiceoverScript: 'Opening. Progress. Turning point. Resolution.',
    scenes: [{}, {}, {}, {}],
  });

  assert.deepEqual(
    plan.scenes.map((scene) => scene.mediaType),
    ['image', 'image', 'video', 'image']
  );
  assert.match(plan.visualDirection.artStyle, /environments and story objects/);
});

test('short narration does not produce negative or duplicated scene timing', () => {
  const plan = prepareStoryPlan({
    voiceoverScript: 'A story.',
    scenes: [{}, {}, {}],
  });

  assert.deepEqual(
    plan.scenes.map((scene) => scene.narrationCue),
    ['A', 'story.', '']
  );
  assert.ok(plan.scenes.every((scene) => scene.durationRatio >= 1));
});

test('story character references and scene cast are kept to valid named designs', () => {
  const lead = {
    id: 'mara',
    name: 'Mara',
    visualDescription: 'Short dark curls and an ochre jacket.',
  };
  const plan = prepareStoryPlan({
    recurringCharacters: [lead, { name: 'Incomplete' }, null],
    scenes: [{ characters: ['Mara', 42, null] }],
  });

  assert.deepEqual(plan.recurringCharacters, [lead]);
  assert.deepEqual(plan.scenes[0].characters, ['Mara']);
});

test('story rendering can detect scenes that would otherwise use placeholder artwork', () => {
  const missingScenes = getUnresolvedStorySceneNumbers([
    { imageUrl: '/generated/scene-1.png' },
    { videoUrl: '/generated/scene-2.mp4' },
    {},
  ]);

  assert.deepEqual(missingScenes, [3]);
});
