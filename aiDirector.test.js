import assert from 'node:assert/strict';
import test from 'node:test';
import { directVideoPrompt, ensureSceneImagePrompts } from './aiDirector.js';

test('Cloudflare Workers AI plans scenes without requiring Gemini and returns the normalized plan', async () => {
  const originalFetch = globalThis.fetch;
  const plan = {
    title: 'How a Ballpoint Pen Works',
    voiceoverScript: 'A tiny metal ball carries ink onto the page.',
    scenes: [{
      sceneDescription: 'Macro view of the rolling ball at the pen tip.',
      narrationCue: 'A tiny metal ball carries ink onto the page.',
    }],
  };
  let requestUrl = '';
  let requestBody;
  globalThis.fetch = async (url, options) => {
    requestUrl = String(url);
    requestBody = JSON.parse(options.body);
    return new Response(JSON.stringify({
      success: true,
      result: { response: JSON.stringify(plan) },
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  try {
    const result = await directVideoPrompt({
      planningProvider: 'cloudflare',
      cloudflareAccountId: 'account-id',
      cloudflareApiToken: 'test-token',
      prompt: 'Explain how a ballpoint pen works.',
      templateStyle: 'story-mode',
    });

    assert.match(requestUrl, /@cf\/meta\/llama-3\.1-8b-instruct$/);
    assert.equal(requestBody.messages[1].role, 'user');
    assert.match(requestBody.messages[1].content, /Explain how a ballpoint pen works/);
    assert.equal(result.templateStyle, 'story-mode');
    assert.equal(result.scenes.length, 1);
    assert.equal(result.subtitles, plan.voiceoverScript);
    assert.ok(result.scenes[0].imagePrompt.length > 0);
    assert.equal(result.scenes[0].mediaType, 'image');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Cloudflare planning errors are surfaced instead of silently using a fallback plan', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    success: false,
    errors: [{ message: 'Workers AI model is unavailable for this account.' }],
  }), { status: 403, headers: { 'content-type': 'application/json' } });

  try {
    await assert.rejects(
      directVideoPrompt({
        planningProvider: 'cloudflare',
        cloudflareAccountId: 'account-id',
        cloudflareApiToken: 'test-token',
        prompt: 'Create a short explainer.',
      }),
      /Workers AI model is unavailable/
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('blank scene image prompts are filled with distinct concept-specific visuals', () => {
  const plan = ensureSceneImagePrompts(
    {
      title: 'Inside a Ballpoint Pen',
      templateStyle: 'motion-graphics',
      scenes: [
        { sceneDescription: 'Macro view of the small rolling ball at the metal writing tip.' },
        { sceneDescription: 'Exploded view of the ink reservoir inside the pen barrel.' },
      ],
    },
    'Explain the different parts of a ballpoint pen and how each part works.'
  );

  assert.ok(plan.scenes.every((scene) => scene.imagePrompt.trim().length > 0));
  assert.match(plan.scenes[0].imagePrompt, /rolling ball at the metal writing tip/);
  assert.match(plan.scenes[1].imagePrompt, /ink reservoir inside the pen barrel/);
  assert.match(plan.scenes[0].imagePrompt, /ballpoint pen/i);
  assert.notEqual(plan.scenes[0].imagePrompt, plan.scenes[1].imagePrompt);
});

test('existing scene image prompts keep their direction and are completed idempotently', () => {
  const original = {
    title: 'Pen Materials',
    templateStyle: 'motion-graphics',
    scenes: [{
      imagePrompt: 'A crisp macro photograph of a brushed steel pen clip.',
      sceneDescription: 'Show the clip attached to the cap.',
    }],
  };

  const firstPass = ensureSceneImagePrompts(original, 'Explain the materials in a pen.');
  const secondPass = ensureSceneImagePrompts(firstPass, 'Explain the materials in a pen.');

  assert.match(firstPass.scenes[0].imagePrompt, /^A crisp macro photograph/);
  assert.match(firstPass.scenes[0].imagePrompt, /clip attached to the cap/);
  assert.equal(secondPass.scenes[0].imagePrompt, firstPass.scenes[0].imagePrompt);
});

test('scene plans receive a concise focus label and varied Remotion camera moves', () => {
  const plan = ensureSceneImagePrompts({
    templateStyle: 'motion-graphics',
    scenes: [
      { narrationCue: 'The steel ball rolls at the pen tip.' },
      { sceneDescription: 'Ink moves through the narrow reservoir.' },
      { visualLabel: 'The cap clip', sceneDescription: 'A close-up of the pen clip.' },
    ],
  });

  assert.equal(plan.scenes[0].visualLabel, 'STEEL BALL ROLLS PEN TIP');
  assert.equal(plan.scenes[1].visualLabel, 'INK MOVES NARROW RESERVOIR');
  assert.equal(plan.scenes[2].visualLabel, 'CAP CLIP');
  assert.deepEqual(
    plan.scenes.map((scene) => scene.decorations.cameraMotion),
    ['push', 'pan-left', 'pull']
  );
  assert.deepEqual(
    plan.scenes.slice(1).map((scene) => scene.transition.type),
    ['cross-dissolve', 'cross-dissolve']
  );
});


test('Cloudflare object response and non-string voiceoverScript never throw rawText.replace error', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    success: true,
    result: {
      response: {
        title: 'Clockwork Wonder',
        voiceoverScript: ['A lonely clockmaker winds each spring.', 'At midnight the workshop comes alive.'],
        scenes: [
          { sceneDescription: 'Candlelit wooden workbench lined with brass gears.', narrationCue: 'A lonely clockmaker winds each spring.' },
        ],
      },
    },
  }), { status: 200, headers: { 'content-type': 'application/json' } });

  try {
    const result = await directVideoPrompt({
      planningProvider: 'cloudflare',
      cloudflareAccountId: 'account-id',
      cloudflareApiToken: 'test-token',
      prompt: 'A clockmaker story.',
      templateStyle: 'motion-graphics',
    });

    assert.equal(result.title, 'Clockwork Wonder');
    assert.equal(result.voiceoverScript, 'A lonely clockmaker winds each spring. At midnight the workshop comes alive.');
    assert.equal(result.scenes.length, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Cloudflare prose-wrapped JSON extracts plan cleanly without throwing parse errors', async () => {
  const originalFetch = globalThis.fetch;
  const plan = {
    title: 'Paris Mornings',
    voiceoverScript: 'Sunlight warms the café tables along the Seine.',
    scenes: [{ sceneDescription: 'Espresso cup steaming on a bistro table.' }],
  };
  globalThis.fetch = async () => new Response(JSON.stringify({
    success: true,
    result: {
      response: `Here is your requested JSON plan:\n\`\`\`json\n${JSON.stringify(plan)}\n\`\`\`\nHope you like it!`,
    },
  }), { status: 200, headers: { 'content-type': 'application/json' } });

  try {
    const result = await directVideoPrompt({
      planningProvider: 'hybrid',
      cloudflareAccountId: 'account-id',
      cloudflareApiToken: 'test-token',
      apiKey: 'gemini-backup-key',
      prompt: 'Paris mornings.',
      templateStyle: 'motion-graphics',
    });

    assert.equal(result.title, 'Paris Mornings');
    assert.equal(result.planningProvider, 'cloudflare');
    assert.equal(result.scenes.length, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test('motion-graphics plans align narrationCue, word-weighted durationRatio, and spoken-subject image prompts', () => {
  const plan = ensureSceneImagePrompts(
    {
      title: 'From Fields to Fortune',
      templateStyle: 'motion-graphics',
      voiceoverScript:
        "Meet John, a small-town farmer who's been working the land for years. He's got a green thumb, but his wallet's always a little green too.",
      scenes: [
        { sceneDescription: 'Farmer plowing fields in morning sunlight.', imagePrompt: 'Farmer plowing green fields.' },
        { sceneDescription: 'Hands caring for leafy green plants.', imagePrompt: 'Hands tending leafy green plants.' },
        { sceneDescription: 'Close-up of prosperity sunset.', imagePrompt: 'Warm sunset skyline of prosperity.' },
      ],
    },
    'a farmer becomes rich'
  );

  assert.ok(plan.scenes.every((scene) => scene.narrationCue && scene.durationRatio >= 1));
  assert.match(plan.scenes[2].narrationCue, /wallet/i);
  assert.match(plan.scenes[2].imagePrompt, /^Directly depict .*wallet/i);

  const secondPass = ensureSceneImagePrompts(plan, 'a farmer becomes rich');
  assert.equal(secondPass.scenes[2].imagePrompt, plan.scenes[2].imagePrompt);
});
