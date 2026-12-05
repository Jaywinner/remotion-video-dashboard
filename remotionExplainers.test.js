import assert from 'node:assert/strict';
import test from 'node:test';
import { createLocalPenExplainer, synchronizePenNarration } from './remotionExplainers.js';

test('pen-parts requests produce a complete local Remotion explainer plan', () => {
  const plan = createLocalPenExplainer(
    'Make a video taking a pen apart and explaining its different parts.',
    { durationSeconds: 15 }
  );

  assert.equal(plan.visualEngine, 'remotion-local');
  assert.equal(plan.localExplainerType, 'pen');
  assert.equal(plan.scenes.length, 5);
  assert.deepEqual(
    plan.scenes.map((scene) => scene.remotionVisual.stage),
    ['overview', 'exploded', 'tip', 'ink-flow', 'writing']
  );
  assert.deepEqual(
    plan.scenes.slice(1).map((scene) => scene.transition.type),
    ['cross-dissolve', 'cross-dissolve', 'cross-dissolve', 'cross-dissolve']
  );
  assert.ok(plan.scenes.slice(1).every((scene) => scene.transition.durationFrames === 8));
  assert.ok(plan.scenes.every((scene) =>
    scene.narrationCue && scene.sceneDescription && scene.visualLabel && !scene.imagePrompt
  ));
  assert.ok(plan.suggestedDurationSeconds >= 15);
});

test('local pen explainer skips unsupported pen mechanisms and unrelated prompts', () => {
  assert.equal(createLocalPenExplainer('Explain how a fountain pen works.'), null);
  assert.equal(createLocalPenExplainer('Make a video about a city at night.'), null);
  assert.equal(
    createLocalPenExplainer('Explain the parts of a pen.', { templateStyle: 'story-mode' }),
    null
  );
});

test('edited local narration stays aligned with its scene captions', () => {
  const plan = createLocalPenExplainer(
    'Explain the parts of a pen.',
    { durationSeconds: 15 }
  );
  const voiceoverScript = 'First inspect the whole pen. Next separate the refill and barrel. Then zoom in on the ball tip. Follow ink through its narrow channel. Finally write a clean line on paper.';
  const synchronizedPlan = synchronizePenNarration({ ...plan, voiceoverScript });

  assert.deepEqual(synchronizedPlan.scenes.map((scene) => scene.narrationCue), [
    'First inspect the whole pen.',
    'Next separate the refill and barrel.',
    'Then zoom in on the ball tip.',
    'Follow ink through its narrow channel.',
    'Finally write a clean line on paper.',
  ]);
  assert.ok(synchronizedPlan.scenes.every((scene) => scene.durationRatio > 0));
});

test('short edited narration is not discarded when fewer than five words are provided', () => {
  const plan = createLocalPenExplainer('Explain the parts of a pen.');
  const voiceoverScript = 'Simple pen. Clean ink.';
  const synchronizedPlan = synchronizePenNarration({ ...plan, voiceoverScript });

  assert.equal(
    synchronizedPlan.scenes.map((scene) => scene.narrationCue).filter(Boolean).join(' '),
    voiceoverScript
  );
});
