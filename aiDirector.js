import { GoogleGenAI } from '@google/genai';
import { matchAudioTrack } from './audioLibrary.js';
import { alignNarrationToScenes, prepareStoryPlan } from './storyMode.js';

const DIRECTOR_MODEL = 'gemini-3.8-flash';
const FALLBACK_MODEL = 'gemini-3.5-flash';
const SCENE_CAMERA_MOTIONS = [
  'push',
  'pan-left',
  'pull',
  'pan-right',
  'drift',
  'slow-zoom-in',
];
const SCENE_LABEL_FILLER_WORDS = new Set([
  'a',
  'an',
  'the',
  'is',
  'are',
  'of',
  'at',
  'in',
  'on',
  'through',
  'for',
  'with',
]);

function isProviderLimitError(err) {
  const status = Number(err?.status || err?.statusCode);
  const message = String(err?.message || err || '').toLowerCase();
  return (
    [401, 403, 429].includes(status) ||
    /\b401\b|\b403\b|\b429\b|permission.?denied|unauthenticated|resource.?exhausted|rate.?limit|quota exceeded|daily limit/.test(message)
  );
}

function extractInteractionText(interaction) {
  if (!interaction) return '';
  if (typeof interaction.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text;
  }
  if (Array.isArray(interaction.outputs)) {
    for (let i = interaction.outputs.length - 1; i >= 0; i--) {
      const out = interaction.outputs[i];
      if (out?.text) return out.text;
    }
  }
  if (Array.isArray(interaction.steps)) {
    for (let i = interaction.steps.length - 1; i >= 0; i--) {
      const step = interaction.steps[i];
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        const textPart = step.content.find((c) => c.type === 'text' && c.text);
        if (textPart) return textPart.text;
      }
    }
  }
  return '';
}

function normalizeCloudflareDirectorText(value) {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    return value.map(normalizeCloudflareDirectorText).filter(Boolean).join('\n');
  }
  if (!value || typeof value !== 'object') {
    return value == null ? '' : String(value);
  }

  // If Cloudflare returned the parsed plan object directly, serialize it instead of recursing into scene fields.
  if (Array.isArray(value.scenes)) {
    return JSON.stringify(value);
  }

  for (const key of ['response', 'text', 'content', 'output_text', 'generated_text']) {
    if (key in value) {
      const text = normalizeCloudflareDirectorText(value[key]);
      if (text) return text;
    }
  }
  return JSON.stringify(value);
}

function extractDirectorJsonString(rawText) {
  const source = typeof rawText === 'string' ? rawText : normalizeCloudflareDirectorText(rawText);
  const stripped = String(source || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  try {
    JSON.parse(stripped);
    return stripped;
  } catch {
    const fencedMatch = stripped.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fencedMatch?.[1]) {
      const inner = fencedMatch[1].trim();
      try {
        JSON.parse(inner);
        return inner;
      } catch {
        // Continue to brace scan
      }
    }
    const firstBrace = stripped.indexOf('{');
    const lastBrace = stripped.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return stripped.slice(firstBrace, lastBrace + 1);
    }
    return stripped;
  }
}

async function requestCloudflareDirector({ accountId, apiToken, systemInstruction, promptInput }) {
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/@cf/meta/llama-3.1-8b-instruct`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: `${systemInstruction}\nReturn only a valid JSON object, without markdown fences.` },
          { role: 'user', content: promptInput },
        ],
        max_tokens: 8192,
      }),
      signal: AbortSignal.timeout(60000),
    }
  );
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.success !== true) {
    const details = Array.isArray(data.errors)
      ? data.errors.map((item) => item?.message).filter(Boolean).join('; ')
      : '';
    throw new Error(details || `Cloudflare planning failed (HTTP ${response.status}).`);
  }
  return normalizeCloudflareDirectorText(data.result?.response ?? data.result);
}

function getSceneElementDetails(scene) {
  const details = [];
  for (const element of Array.isArray(scene.elements) ? scene.elements : []) {
    if (!element || typeof element !== 'object') continue;
    details.push(
      element.kicker,
      element.content,
      element.subcontent,
      element.topText,
      element.bottomText
    );
    for (const card of Array.isArray(element.cards) ? element.cards : []) {
      if (card && typeof card === 'object') details.push(card.title, card.caption);
    }
    for (const layer of Array.isArray(element.layers) ? element.layers : []) {
      if (layer && typeof layer === 'object') {
        details.push(layer.kicker, layer.text, layer.title, layer.label, layer.caption);
      }
    }
  }
  return details
    .filter((detail) => typeof detail === 'string' && detail.trim())
    .map((detail) => detail.trim());
}

const SPOKEN_STOP_WORDS = new Set([
  'about', 'after', 'again', 'against', 'almost', 'alone', 'along', 'already', 'also', 'although',
  'always', 'among', 'another', 'around', 'because', 'before', 'being', 'below', 'between', 'both',
  'could', 'during', 'each', 'either', 'enough', 'even', 'every', 'first', 'from', 'good', 'great',
  'have', 'having', 'here', 'hers', 'herself', 'himself', 'into', 'just', 'keep', 'keeps', 'kept',
  'know', 'knows', 'like', 'likely', 'little', 'made', 'make', 'makes', 'making', 'many', 'more',
  'most', 'much', 'must', 'myself', 'near', 'never', 'next', 'only', 'other', 'others', 'ours',
  'over', 'own', 'perhaps', 'quite', 'rather', 'really', 'right', 'same', 'several', 'should',
  'since', 'small', 'some', 'someone', 'something', 'sometimes', 'still', 'story', 'such', 'take',
  'takes', 'taking', 'than', 'that', 'their', 'theirs', 'them', 'themselves', 'then', 'there',
  'these', 'they', 'thing', 'things', 'this', 'those', 'though', 'through', 'time', 'times',
  'today', 'together', 'toward', 'towards', 'under', 'until', 'very', 'want', 'wants', 'were',
  'what', 'when', 'where', 'whether', 'which', 'while', 'whole', 'whose', 'will', 'with', 'within',
  'without', 'work', 'working', 'works', 'would', 'years', 'your', 'yours', 'yourself',
]);

function extractSpokenKeywords(cueText) {
  if (typeof cueText !== 'string' || !cueText.trim()) return [];
  const words = cueText
    .toLowerCase()
    .replace(/'s\b/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length >= 4 && !SPOKEN_STOP_WORDS.has(word));
  return [...new Set(words)];
}

export function ensureSceneImagePrompts(plan, sourcePrompt = '') {
  if (!plan || !Array.isArray(plan.scenes)) return plan;

  const concept = cleanScriptString(sourcePrompt).slice(0, 600).replace(/[.!?]+$/, '').trim();
  const narrationText = typeof plan.voiceoverScript === 'string' && plan.voiceoverScript.trim()
    ? plan.voiceoverScript.trim()
    : typeof plan.subtitles === 'string'
      ? plan.subtitles.trim()
      : '';
  const scenesToEnrich = narrationText && plan.visualEngine !== 'remotion-local'
    ? alignNarrationToScenes(plan.scenes, narrationText)
    : plan.scenes;

  const cinematicStyle =
    plan.templateStyle === 'story-mode'
      ? `A full-bleed cinematic 2D story illustration in ${plan.visualDirection?.artStyle || 'an expressive, painterly animation style'}.`
      : 'A cinematic, high-detail editorial image that clearly shows the exact spoken subject.';

  return {
    ...plan,
    scenes: scenesToEnrich.map((scene, index) => {
      if (!scene || typeof scene !== 'object') return scene;

      const labelSource = [
        scene.visualLabel,
        scene.visualFocus,
        scene.narrationCue,
        scene.sceneDescription,
      ].find((detail) => typeof detail === 'string' && detail.trim());
      const visualLabel = (labelSource || `Scene ${index + 1}`)
        .split(/[.!?]/, 1)[0]
        .replace(/[^\w\s'-]/g, ' ')
        .trim()
        .split(/\s+/)
        .filter((word) => word && !SCENE_LABEL_FILLER_WORDS.has(word.toLowerCase()))
        .slice(0, 5)
        .join(' ')
        .toUpperCase();
      const decorations =
        scene.decorations && typeof scene.decorations === 'object'
          ? scene.decorations
          : {};
      const transition =
        scene.transition && typeof scene.transition === 'object'
          ? scene.transition
          : {};
      const cameraMotion = plan.templateStyle === 'motion-graphics'
        ? SCENE_CAMERA_MOTIONS.includes(decorations.cameraMotion)
          ? decorations.cameraMotion
          : SCENE_CAMERA_MOTIONS[index % SCENE_CAMERA_MOTIONS.length]
        : decorations.cameraMotion;

      const sceneDetails = [
        scene.visualFocus,
        scene.sceneDescription,
        scene.narrationCue,
        ...getSceneElementDetails(scene),
      ]
        .filter((detail) => typeof detail === 'string' && detail.trim())
        .map((detail) => detail.trim());
      const existingPrompt =
        typeof scene.imagePrompt === 'string' ? scene.imagePrompt.trim() : '';
      const spokenKeywords = extractSpokenKeywords(scene.narrationCue);
      const missingSpokenKeywords = spokenKeywords.filter(
        (keyword) => !existingPrompt.toLowerCase().includes(keyword)
      );
      const spokenAnchor =
        missingSpokenKeywords.length > 0 && scene.narrationCue
          ? `Directly depict ${missingSpokenKeywords.slice(0, 4).join(', ')} matching the spoken line "${scene.narrationCue.trim()}". `
          : '';
      const missingDetails = sceneDetails.filter(
        (detail) => !existingPrompt.toLowerCase().includes(detail.toLowerCase())
      );
      const context = [
        missingDetails.length ? `Depict this exact scene: ${missingDetails.join('. ')}.` : '',
        concept &&
        !existingPrompt.toLowerCase().includes(concept.toLowerCase()) &&
        !scene.narrationCue
          ? `Video concept: ${concept}.`
          : '',
      ]
        .filter(Boolean)
        .join(' ');
      const hasRichVectorCanvas =
        plan.templateStyle === 'motion-graphics' &&
        Array.isArray(scene.elements) &&
        scene.elements.some(
          (el) =>
            (el?.type === 'vector-canvas' && Array.isArray(el.shapes) && el.shapes.length >= 4) ||
            ['kinetic-focus', 'orb-waveform', 'vector-metaphor'].includes(el?.type)
        );
      const imagePrompt = existingPrompt
        ? `${spokenAnchor}${existingPrompt}${context ? ` ${context}` : ''}`
        : hasRichVectorCanvas
          ? ''
          : `${spokenAnchor}${cinematicStyle} ${context || `Show the specific subject and action from scene ${index + 1} of ${plan.title || 'this video'}.`} Use a distinct, concrete composition; show the actual object, component, or event being discussed rather than a generic gradient or icon. Make named parts prominent and recognizable. No text, labels, or watermarks.`;

      return {
        ...scene,
        imagePrompt,
        visualLabel,
        decorations: plan.templateStyle === 'motion-graphics'
          ? { ...decorations, cameraMotion }
          : decorations,
        transition: plan.templateStyle === 'motion-graphics' && index > 0
          ? { ...transition, type: transition.type || 'cross-dissolve', durationFrames: transition.durationFrames || 10 }
          : scene.transition,
      };
    }),
  };
}

function buildMotionGraphicsInstruction() {
  return `You are a world-class Apple Keynote / Stripe / minimalist geometric motion-graphics director.

CRITICAL DESIGN RULE — ZERO TEMPLATES, 100% BESPOKE INVENTION:
- NEVER reuse canned sample layouts, generic placeholder names, or stock metaphors! Every single video you direct must invent an ORIGINAL visual language, domain-matched color system, custom-drawn SVG geometry, and bespoke UI/typographic compositions uniquely conceived for THAT exact topic and spoken script.
- Treat the clean craft of Apple product launches, Stripe/Linear UI motion, and minimalist monochrome philosophy shorts purely as your QUALITY STANDARD (generous negative space, 1 clear visual focal idea per cut, smooth blur-to-sharp word typography, subtle frosted glass borders, crisp floating shadows, smooth lighting contrast) — NEVER as a cookie-cutter template!

CANVAS & COLOR VARIATION (MATCH THE TOPIC — NEVER USE ONE FIXED BACKGROUND FORMAT):
Invent a fresh, domain-matched color palette ("colorPalette") and vary canvas styles freely across cuts — do NOT lock every video into the same grey grid or white/black template:
- Vibrant color-blocking ("mode": "vibrant"): Bold saturated backgrounds (e.g. deep forest green #064e3b + gold #facc15, electric mint #34d399 + ink #0f172a, crimson #dc2626 + white, royal cobalt #1d4ed8 + amber) for high-energy reels.
- Clean studio / editorial ("mode": "light" | "editorial" | "studio-light"): Warm cream (#faf6f0), crisp off-white (#f8fafc), or soft studio light (#f3f4f6).
- Deep cinematic dark ("mode": "dark" | "obsidian-glow"): Charcoal, midnight navy, or obsidian with subtle radial "ambientOrbs".
- Architectural grid ("mode": "drafting-grid"): Only when a blueprint/engineering aesthetic fits the topic.

TWO GENERATIVE MOTION COMPOSERS (INVENT CUSTOM GRAPHICS FROM SCRATCH ON EVERY CUT):

1) "vector-canvas" — Author completely NEW animated SVG artwork per scene depicting THIS scene's exact metaphor, diagram, object, mechanism, or physical flow (viewBox "0 0 800 460"):
{
  "type": "vector-canvas",
  "topText": "<Optional opening half of spoken phrase>",
  "bottomText": "<Optional payoff second half>",
  "highlightWord": "<1 keyword>",
  "typographyStyle": "blur-cascade" | "tracking-settle" | "clean-fade",
  "backdropGlow": { "color": "accent", "radius": 520, "cx": 50, "cy": 50, "intensity": 0.24 },
  "defs": [{ "id": "g1", "type": "linearGradient", "stops": [{ "offset": "0%", "color": "accent" }, { "offset": "100%", "color": "secondary" }] }],
  "shapes": [
    {
      "kind": "circle" | "ellipse" | "rect" | "line" | "path" | "polygon" | "polyline" | "text",
      "cx": 400, "cy": 230, "r": 80, "d": "<Custom SVG path>", "points": "<polygon pts>",
      "fill": "none" | "accent" | "secondary" | "ink" | "glass" | "url(#g1)" | "<#hex>",
      "stroke": "accent" | "ink" | "<#hex>", "strokeWidth": 2.5,
      "shadow": true, "glow": true,
      "animate": {
        "entry": "draw" | "spring-pop" | "slide-up" | "slide-left" | "scale-in" | "fade",
        "delay": 0, "duration": 22,
        "loop": "float" | "orbit" | "rotate" | "pulse" | "breathe" | "wave" | "pendulum" | "dash-flow" | "tick",
        "speed": 1, "amplitude": 8, "orbitRadius": 48
      }
    }
  ]
}
TIPS for unforgettable custom "vector-canvas" art:
- Layer 6 to 14 complementary SVG primitives with staggered "delay" (0, 4, 8, 12...) so the illustration builds in rhythm with narration!
- Combine structural outlines ("entry": "draw"), sculpted/shadowed main shapes ("shadow": true, "loop": "float"), traveling signals along curved splines ("kind": "path", "loop": "dash-flow"), and orbiting focal particles ("loop": "orbit").

2) "motion-stage" — Compose custom spatial UI, data telemetry, product views, device showcases, and kinetic typography from composable blocks tailored uniquely to THIS prompt:
{
  "type": "motion-stage",
  "arrangement": "center-stack" | "split-horizontal" | "split-vertical" | "bento-custom",
  "deviceFrame": "none" | "phone" | "browser",
  "tilt3d": { "rotateX": 4, "rotateY": -8, "rotateZ": 0 },
  "layers": [
    // Mix & match ANY topic-relevant layers with staggered "delayFrames" and "enterMotion": "blur-in" | "spring-up" | "slide-left" | "scale-pop":
    { "kind": "headline", "kicker": "<Short context>", "text": "<Key spoken line>", "highlightWord": "<word>", "revealStyle": "blur-cascade" | "mask-up" | "tracking-settle" | "word-pop", "size": "xl" | "lg" | "md" },
    { "kind": "glass-panel", "title": "<Domain-specific header>", "badge": "<Status>", "caption": "<Detail>", "glow": true, "layers": [/* Nested child layers! */], "shapes": [/* Optional mini custom SVG! */] },
    { "kind": "stat-bar", "label": "<Topic metric>", "valueText": "<Real value>", "targetPercent": 84, "styleVariant": "pill-slider" | "big-kpi" },
    { "kind": "list-item", "title": "<Topic event/step/item>", "subtitle": "<Detail>", "badge": "<Tag>", "activeHighlight": true },
    { "kind": "typing-bar", "text": "<Topic-specific query/command>", "badge": "<Action>" },
    { "kind": "sparkline", "label": "<Metric trend>", "valueText": "+42%", "points": [12, 18, 16, 32, 48, 76, 92] },
    { "kind": "equalizer", "barCount": 14, "barHeight": 68 },
    { "kind": "halo-orb", "orbSize": 180 },
    { "kind": "inline-vector", "viewBox": "0 0 600 320", "shapes": [/* Custom topic-specific SVG! */] },
    { "kind": "media-card", "caption": "<Optional overlay>", "badge": "<Optional tag>" }
  ]
}

SUBJECT-FIRST & NO GENERIC FILLER RULE (CRITICAL):
- NEVER use generic SaaS filler ("typing-bar" search boxes, "+42% sparkline" charts, "equalizer" bars, or generic "glass-panel" dashboards) UNLESS the user prompt is literally about software analytics, search, or audio!
- NEVER draw real-world physical objects (cars, phones, hardware, food, sneakers, people, buildings) using basic SVG <rect> or <circle> shapes!
- Whenever the prompt is about a real-world object, product, car, food, or place (e.g. a Tesla car, headphones, espresso, sneaker), set a concrete studio/editorial "imagePrompt" on at least 2-3 scenes depicting THAT exact subject (no text/watermarks), AND either use { "kind": "media-card" } inside "motion-stage" OR leave "elements": [] for full-bleed animated imagery paired with bold kinetic typography!
- Reserve "vector-canvas" strictly for abstract diagrams, charts, geometric metaphors, and icons. For pure vector/typography scenes, keep "imagePrompt" omitted/empty.

PACING, SCRIPT & SYNC RULES:
- Write natural, crisp spoken narration in "voiceoverScript" (zero camera instructions).
- Split ALL exact words of "voiceoverScript" consecutively into 4 to 6 tight cuts ("narrationCue", ~1.5s-3.5s per cut) without skipping or repeating a single word.
- Every cut's visual concept MUST directly embody what the narrator says in THAT cut's "narrationCue".
- Never repeat the same "canvas.mode" or same composition structure on consecutive cuts. Contrast typographic hero cuts with custom vector cuts and bespoke UI/data stages.
- Vary smooth transitions across cuts ("cross-dissolve" | "zoom-through" | "slide-push-up" | "slide-push-left" | "fade-black", durationFrames: 12).
- Keep "imagePrompt" omitted/empty on Motion Graphics scenes so Remotion renders pure razor-sharp 30fps motion graphics without cluttered stock photos.

RETURN ONLY VALID JSON:
{
  "templateStyle": "motion-graphics",
  "title": "<Punchy 3-6 word title>",
  "visualStoryboard": "<Narrative summary of the bespoke visual system designed uniquely for this topic>",
  "voiceoverScript": "<Pure spoken narration only>",
  "subtitles": "<Same clean narration text>",
  "suggestedVoice": "Charon" | "Puck" | "Kore" | "Aoede" | "Leda" | "Fenrir" | "Orus" | "Zephyr",
  "suggestedTone": "warm and conversational" | "storytelling and narrative" | "energetic and excited" | "calm and relaxed" | "dramatic and intense",
  "soundDesign": {
    "genre": "lofi" | "cinematic" | "inspiring" | "synthwave" | "trap",
    "moodDescription": "<Describe instrumentation & vibe>",
    "tempoBpm": 100,
    "scale": "major" | "minor",
    "beatStyle": "lofi-groove" | "cinematic-pulse" | "piano-melody" | "synth-arpeggio" | "trap-pulse"
  },
  "globalStyle": { "primaryColor": "<Domain-matched Hex>", "fontFamily": "Inter, system-ui, sans-serif" },
  "colorPalette": ["<Hex 1>", "<Hex 2>", "<Hex 3>"],
  "scenes": [
    {
      "narrationCue": "<Exact consecutive excerpt from voiceoverScript>",
      "sceneDescription": "<Custom motion choreography invented for this beat>",
      "decorations": { "cameraMotion": "push" },
      "transition": { "type": "cross-dissolve", "durationFrames": 12 },
      "canvas": { "mode": "studio-light", "background": "#f3f4f6", "textColor": "#111827", "accentColor": "<Hex>", "haloRings": true },
      "elements": [
        {
          "type": "motion-stage",
          "arrangement": "center-stack",
          "layers": [
            { "kind": "headline", "text": "<Topic-specific opening line>", "highlightWord": "<Word>", "revealStyle": "blur-cascade", "size": "xl" }
          ]
        }
      ]
    }
  ]
}`;
}

function buildStoryModeInstruction() {
  return `You are a story-first animation director, visual storyteller, and editor.

SELECTED TEMPLATE: "story-mode"
Create a complete visual story for vertical or widescreen video. Default to a cinematic illustrated 2D treatment with expressive linework, tactile colors, memorable environments, meaningful objects, varied camera framing, and painterly light. Let the story's places, actions, and visual details lead; include people only when the story needs them. Never use a presenter, mascot, avatar, or repeated portrait as a substitute for story scenes. Never reproduce or name characters, designs, scenes, or distinctive elements from an existing show or film.
If the user's concept names an existing show or recognizable character, preserve only the broad non-identifying premise and invent an original cast, setting, and plot details.

STRICT RULES:
1. STORY & SPOKEN NARRATION:
   - Turn the concept into a concise story with a clear opening, progression, turning point, and payoff.
   - Keep "voiceoverScript" as spoken words only. Divide it into exact, consecutive "narrationCue" segments across the scenes; do not paraphrase, skip, or repeat words.
   - LITERAL SPOKEN-VISUAL MATCH: Whenever "narrationCue" names a concrete object, prop, animal, action, or setting (such as a wallet, letter, clock, seed, or doorway), that exact concrete subject MUST be clearly depicted as the hero visual in that scene's "imagePrompt".
   - Write dialogue or narration that gives characters a reason to react, move, and interact; avoid generic narration that could fit any story.

2. VISUAL DIRECTION:
   - Set "visualDirection.artStyle", "visualDirection.colorPalette", and 2 to 5 "visualDirection.recurringMotifs" that make the whole film feel connected.
   - Add up to 3 original recurring characters only if the story genuinely depends on them. Describe their stable appearance in text for continuity; do not make character sheets or turn them into the focus of every shot.
   - Add each scene's participating cast by name in "characters". Leave it empty when a place, object, or action tells the beat better.

3. STORYBOARD AND MEDIA CHOICE (4 to 5 scenes for short stories; 5 to 8 only for long-form):
   - Every scene must move the story forward with a distinct event, choice, reveal, or consequence. Vary establishing views, environmental details, object inserts, action, and payoff shots.
   - Use exactly one "video" or "animation" scene: choose the story's most visually dynamic turning point. Use "image" for every other scene; camera movement in the editor will keep those stills alive without spending extra video requests.
   - Every scene needs a unique "imagePrompt" keyframe. For the one moving scene, provide a concrete "motionPrompt" describing visible subject/object/environment movement and camera motion; for "animation", provide an "animationStyle".
   - Stage people inside story events and environments. Never use a talking avatar, host shot, character sheet, isolated portrait, or repeated face close-up. Do not make every image a character-centered composition.
   - Keep recurring characters' written appearance stable; vary their scale and position while making the environment, action, and story objects clearly visible in every image prompt.
   Every scene MUST have:
   - "layout": "story-frame"
   - "characters": [] (names of recurring characters visible in this scene)
   - "narrationCue": An exact consecutive excerpt from "voiceoverScript" spoken during this scene.
   - "mediaType": "image" | "video" | "animation"
   - "sceneDescription": The event, setting, composition, and visual transition into the next beat.
   - "imagePrompt": Specific image-generation prompt for the scene, shot size, cast, facial expression, action, environment, and visual style. No text or captions inside the image.
   - "motionPrompt": For moving scenes, describe visible character acting and camera movement. Do not rely on blinking or breathing alone.
   - "decorations.cameraMotion": Rotate smoothly across "slow-zoom-in" | "slow-zoom-out" | "pan-left" | "pan-right" | "gentle-drift".
   - "transition": Seamless film transitions ("cross-dissolve" | "zoom-through" | "fade-black" | "slide-push-left", durationFrames: 14).
   - "canvas": { mode: "story-cinema", background: "#050609", textColor: "#ffffff", accentColor: "<accent>", backdropArtwork: "<fallback artworkKey>" }
   - "elements": [] (clean full-bleed film imagery, no boxes or clutter!)

RETURN ONLY VALID JSON:
{
  "templateStyle": "story-mode",
  "title": "<Evocative Short Film Title>",
  "visualDirection": {
    "artStyle": "Original cinematic illustration with expressive linework, tactile colors, memorable environments, and painterly light",
    "colorPalette": ["<Hex>", "<Hex>", "<Hex>"],
    "recurringMotifs": ["<Visual motif>", "<Story object or location>"]
  },
  "visualStoryboard": "<Narrative visual progression across the film's opening, time passage/conflicts, and emotional ending>",
  "voiceoverScript": "<Evocative spoken narration or character dialogue only>",
  "subtitles": "<Same spoken narration text>",
  "suggestedVoice": "Aoede" | "Charon" | "Kore" | "Leda" | "Fenrir" | "Puck",
  "suggestedTone": "storytelling and narrative" | "warm and conversational" | "dramatic and intense",
  "soundDesign": {
    "genre": "cinematic" | "inspiring" | "lofi",
    "moodDescription": "<Emotional film score mood, e.g. 'Warm poignant piano and gentle strings swelling softly'>",
    "tempoBpm": 85,
    "scale": "minor" | "major",
    "beatStyle": "cinematic-pulse"
  },
  "globalStyle": { "primaryColor": "#fde047", "fontFamily": "Inter, system-ui, sans-serif" },
  "colorPalette": ["#fde047", "#f59e0b", "#38bdf8"],
  "scenes": [
    {
      "layout": "story-frame",
      "characters": [],
      "narrationCue": "<Exact consecutive voiceover excerpt>",
      "mediaType": "image",
      "sceneDescription": "<Story event, place, and composition>",
      "imagePrompt": "<Specific story subject, action, setting, composition, and visual style>",
      "motionPrompt": "<Only for video or animation: visible subject/object movement and camera move>",
      "animationStyle": "<Only for animation: visual animation treatment>",
      "transition": { "type": "cross-dissolve", "durationFrames": 14 },
      "canvas": { "mode": "story-cinema", "background": "#050609", "textColor": "#ffffff", "accentColor": "#fde047", "backdropArtwork": "abstract-waves" },
      "decorations": { "cameraMotion": "slow-zoom-in" },
      "elements": []
    }
  ]
}`;
}

async function requestDirectorRawText({
  activeProvider,
  apiKey,
  cloudflareAccountId,
  cloudflareApiToken,
  systemInstruction,
  promptInput,
}) {
  if (activeProvider === 'cloudflare') {
    return requestCloudflareDirector({
      accountId: cloudflareAccountId,
      apiToken: cloudflareApiToken,
      systemInstruction,
      promptInput,
    });
  }

  const client = new GoogleGenAI({ apiKey });
  let interaction;
  try {
    interaction = await client.interactions.create({
      model: DIRECTOR_MODEL,
      system_instruction: systemInstruction,
      input: promptInput,
      store: false,
    });
  } catch (primaryErr) {
    if (isProviderLimitError(primaryErr)) throw primaryErr;
    console.warn(`Primary model (${DIRECTOR_MODEL}) failed, retrying with ${FALLBACK_MODEL}:`, primaryErr.message);
    interaction = await client.interactions.create({
      model: FALLBACK_MODEL,
      system_instruction: systemInstruction,
      input: promptInput,
      store: false,
    });
  }
  return extractInteractionText(interaction);
}

async function generateLongformDirectorPlan({
  activeProvider,
  requestedMode,
  apiKey,
  cloudflareAccountId,
  cloudflareApiToken,
  canUseGemini,
  canUseCloudflare,
  prompt,
  targetDurationMinutes,
  resolvedStyle,
  resolvedRatio,
}) {
  const targetMinutes = Math.max(2, Math.min(30, Number(targetDurationMinutes) || 5));
  const totalTargetWords = Math.round(targetMinutes * 145);
  const chapterCount = Math.max(4, Math.min(24, Math.ceil(totalTargetWords / 170)));
  const wordsPerChapter = Math.round(totalTargetWords / chapterCount);
  const scenesPerChapter = chapterCount <= 6 ? 3 : 2;

  const callJsonWithHybrid = async (sysPrompt, userPrompt) => {
    try {
      const raw = await requestDirectorRawText({
        activeProvider,
        apiKey,
        cloudflareAccountId,
        cloudflareApiToken,
        systemInstruction: sysPrompt,
        promptInput: userPrompt,
      });
      if (!raw) throw new Error('Empty longform response');
      return JSON.parse(extractDirectorJsonString(raw));
    } catch (err) {
      if (requestedMode === 'hybrid') {
        const backupProvider = activeProvider === 'cloudflare' ? 'gemini' : 'cloudflare';
        const hasBackup = backupProvider === 'gemini' ? canUseGemini : canUseCloudflare;
        if (hasBackup) {
          const raw = await requestDirectorRawText({
            activeProvider: backupProvider,
            apiKey,
            cloudflareAccountId,
            cloudflareApiToken,
            systemInstruction: sysPrompt,
            promptInput: userPrompt,
          });
          if (!raw) throw new Error('Empty longform backup response');
          return JSON.parse(extractDirectorJsonString(raw));
        }
      }
      throw err;
    }
  };

  // Stage 1: Master Blueprint & Chapter Outlines
  const outlineSystem = `You are an elite long-form ${resolvedStyle === 'story-mode' ? 'animated film director' : 'YouTube documentary director'}.
Return ONLY valid JSON (no markdown fences) planning a full ${targetMinutes}-minute cohesive multi-chapter video (${chapterCount} sequential chapters, ~${totalTargetWords} spoken words total).
Schema:
{
  "title": "<Compelling title>",
  "visualStoryboard": "<Overall visual arc across all ${chapterCount} chapters>",
  "suggestedVoice": "Charon" | "Puck" | "Kore" | "Aoede" | "Leda" | "Fenrir" | "Orus" | "Zephyr",
  "suggestedTone": "storytelling and narrative" | "warm and conversational" | "dramatic and intense",
  "soundDesign": { "genre": "cinematic" | "lofi" | "inspiring" | "synthwave" | "trap", "moodDescription": "<Score feel>", "tempoBpm": 90, "scale": "minor" | "major", "beatStyle": "cinematic-pulse" },
  "visualDirection": { "artStyle": "<Cohesive style>", "colorPalette": ["#fde047", "#38bdf8", "#0f172a"], "recurringMotifs": ["<Motif 1>", "<Motif 2>"] },
  "recurringCharacters": [{ "name": "<Optional original character>", "visualDescription": "<Stable visual appearance>" }],
  "globalStyle": { "primaryColor": "#38bdf8", "fontFamily": "Inter, system-ui, sans-serif" },
  "colorPalette": ["#38bdf8", "#f59e0b", "#0f172a"],
  "chapterOutlines": [
    { "chapterNumber": 1, "title": "<Chapter title>", "arcSummary": "<Specific narrative beat & details>", "keyVisualSubject": "<Concrete primary setting/objects>" }
  ]
}`;

  const outlineUser = `Template: ${resolvedStyle.toUpperCase()} (${resolvedRatio}), Target Duration: ${targetMinutes} minutes (${chapterCount} chapters, ~${wordsPerChapter} words per chapter).
Topic / Concept:
"""${prompt}"""
Generate ALL ${chapterCount} sequential "chapterOutlines" covering opening hook, progressive story/explanation chapters, climax/insight, and satisfying finale.`;

  const blueprint = await callJsonWithHybrid(outlineSystem, outlineUser);
  const rawOutlines = Array.isArray(blueprint?.chapterOutlines) && blueprint.chapterOutlines.length > 0
    ? blueprint.chapterOutlines.slice(0, chapterCount)
    : [];
  while (rawOutlines.length < chapterCount) {
    const idx = rawOutlines.length + 1;
    rawOutlines.push({
      chapterNumber: idx,
      title: `Chapter ${idx}: Continuing ${blueprint?.title || 'the Journey'}`,
      arcSummary: `Deepen the exploration of ${prompt} in chapter ${idx} of ${chapterCount}.`,
      keyVisualSubject: `Distinct environment and concrete objects for chapter ${idx}`,
    });
  }

  // Stage 2: Expand full spoken prose & scene-by-scene prompts in batches of 3 chapters
  const expandedChapters = [];
  const CHAPTER_BATCH = 3;
  for (let i = 0; i < rawOutlines.length; i += CHAPTER_BATCH) {
    const batch = rawOutlines.slice(i, i + CHAPTER_BATCH);
    const chapterSystem = `You expand chapters for a ${targetMinutes}-minute ${resolvedStyle === 'story-mode' ? 'story film' : 'motion-graphics documentary'}.
STRICT REQUIREMENTS:
- Write COMPLETE, continuous, natural spoken narration for EACH chapter in this batch: aim for ~${wordsPerChapter} words per chapter (minimum ${Math.round(wordsPerChapter * 0.78)} words per chapter). NEVER summarize!
- Split each chapter's narration into ${scenesPerChapter} consecutive "scenes", where each scene has an exact "narrationCue" covering that portion of the chapter's spoken text.
${resolvedStyle === 'motion-graphics'
  ? `- For EACH Motion Graphics scene, invent a unique bespoke animation (NEVER reuse canned templates!) using "vector-canvas" (custom animated SVG shapes: circle, ellipse, rect, line, path, polygon with entry: draw/spring-pop/slide-up and loop: float/orbit/dash-flow/pulse/rotate + topText/bottomText) OR "motion-stage" (custom layout with arrangement, optional deviceFrame: none/phone/browser, and topic-specific layers: headline with revealStyle blur-cascade/mask-up/tracking-settle, glass-panel, stat-bar, list-item, typing-bar, sparkline, equalizer, halo-orb, inline-vector). Vary "studio-light", "drafting-grid", and "obsidian-glow" canvas modes so no two consecutive cuts share the same look.`
  : `- Provide a concrete "imagePrompt" depicting what is literally spoken in "narrationCue".`}
- Return ONLY valid JSON matching:
{
  "chapters": [
    {
      "chapterNumber": 1,
      "title": "<Chapter title>",
      "narration": "<Full ~${wordsPerChapter}-word spoken narration text>",
      "scenes": [
        {
          "layout": "${resolvedStyle === 'story-mode' ? 'story-frame' : 'centered'}",
          "mediaType": "image",
          "narrationCue": "<Exact consecutive excerpt from narration>",
          "sceneDescription": "<Specific visual moment matching narrationCue>",
          ${resolvedStyle === 'story-mode' ? '"imagePrompt": "<Concrete full-frame image depicting the exact subject/objects spoken in narrationCue>",' : ''}
          "transition": { "type": "cross-dissolve", "durationFrames": 12 },
          "canvas": { "mode": "${resolvedStyle === 'story-mode' ? 'story-cinema' : 'obsidian-glow'}", "background": "${resolvedStyle === 'story-mode' ? '#050609' : '#090b10'}", "textColor": "#ffffff", "accentColor": "#38bdf8", "backdropArtwork": "abstract-waves" },
          "decorations": { "cameraMotion": "slow-zoom-in" },
          "elements": ${resolvedStyle === 'motion-graphics' ? '[{ "type": "motion-stage", "arrangement": "center-stack", "layers": [{ "kind": "headline", "text": "<Key phrase from narrationCue>", "highlightWord": "<Keyword>", "revealStyle": "blur-cascade", "size": "xl" }] }]' : '[]'}
        }
      ]
    }
  ]
}`;

    const chapterUser = `Film Title: "${blueprint.title || prompt}"
Style: ${blueprint.visualDirection?.artStyle || resolvedStyle}
${Array.isArray(blueprint.recurringCharacters) && blueprint.recurringCharacters.length ? `Characters: ${blueprint.recurringCharacters.map((c) => `${c.name} (${c.visualDescription})`).join('; ')}` : ''}
Core Topic: """${prompt}"""

Expand ONLY these ${batch.length} chapter(s) (write ~${wordsPerChapter} words of rich spoken narration per chapter, with ${scenesPerChapter} concrete scenes per chapter):
${JSON.stringify(batch, null, 2)}`;

    let batchChapters = [];
    try {
      const batchResp = await callJsonWithHybrid(chapterSystem, chapterUser);
      batchChapters = Array.isArray(batchResp?.chapters) ? batchResp.chapters : [];
    } catch (batchErr) {
      console.warn(`Longform chapter batch ${i + 1} note:`, batchErr.message);
    }

    for (let j = 0; j < batch.length; j++) {
      const outline = batch[j];
      const ch = batchChapters[j] || {};
      let narration = cleanScriptString(ch.narration || '');
      let wordCount = narration.split(/\s+/).filter(Boolean).length;

      // Single expansion retry if the model returned a tiny summary instead of full chapter prose
      if (wordCount < Math.round(wordsPerChapter * 0.55)) {
        try {
          const expandResp = await callJsonWithHybrid(
            `Expand this single chapter into ~${wordsPerChapter} words of vivid spoken narration with ZERO summaries or headings inside "narration", plus ${scenesPerChapter} visual scenes matching each segment. Return ONLY JSON { "narration": "...", "scenes": [...] }.`,
            `Topic: ${prompt}\nChapter Title: ${outline.title}\nSummary/Draft: ${narration || outline.arcSummary}\nTarget minimum spoken words: ${Math.round(wordsPerChapter * 0.85)}.`
          );
          const expandedText = cleanScriptString(expandResp?.narration || '');
          if (expandedText.split(/\s+/).filter(Boolean).length > wordCount) {
            narration = expandedText;
            if (Array.isArray(expandResp?.scenes) && expandResp.scenes.length > 0) {
              ch.scenes = expandResp.scenes;
            }
          }
        } catch {
          // Keep existing narration if expansion call fails
        }
      }

      if (!narration) {
        narration = `${outline.title}. ${outline.arcSummary}`;
      }

      let rawScenes = Array.isArray(ch.scenes) && ch.scenes.length > 0
        ? ch.scenes
        : Array.from({ length: scenesPerChapter }, (_, sIdx) => ({
            layout: resolvedStyle === 'story-mode' ? 'story-frame' : 'centered',
            mediaType: 'image',
            sceneDescription: `${outline.keyVisualSubject || outline.arcSummary} (part ${sIdx + 1})`,
            imagePrompt: `${outline.keyVisualSubject || outline.arcSummary}. Cinematic frame ${sIdx + 1}.`,
            transition: { type: 'cross-dissolve', durationFrames: 12 },
            canvas: {
              mode: resolvedStyle === 'story-mode' ? 'story-cinema' : 'dark',
              background: '#050609',
              textColor: '#ffffff',
              accentColor: blueprint.globalStyle?.primaryColor || '#38bdf8',
              backdropArtwork: 'abstract-waves',
            },
            decorations: { cameraMotion: SCENE_CAMERA_MOTIONS[(i + j + sIdx) % SCENE_CAMERA_MOTIONS.length] },
            elements: [],
          }));

      rawScenes = rawScenes.map((s) => ({
        ...s,
        layout: resolvedStyle === 'story-mode' ? 'story-frame' : (s.layout || 'centered'),
        mediaType: 'image',
        elements: Array.isArray(s.elements) ? s.elements : [],
      }));

      const enriched = ensureSceneImagePrompts(
        {
          templateStyle: resolvedStyle,
          title: ch.title || outline.title,
          visualDirection: blueprint.visualDirection,
          voiceoverScript: narration,
          subtitles: narration,
          scenes: alignNarrationToScenes(rawScenes, narration),
        },
        prompt
      );

      expandedChapters.push({
        chapterNumber: outline.chapterNumber || expandedChapters.length + 1,
        title: ch.title || outline.title,
        narration,
        scenes: enriched.scenes,
      });
    }
  }

  const fullScript = expandedChapters.map((c) => c.narration).join(' ');
  const soundDesign = blueprint?.soundDesign || inferSoundDesignFromPrompt(prompt, resolvedStyle);
  soundDesign.matchedTrack = matchAudioTrack(prompt, soundDesign);

  const previewScenes = expandedChapters.flatMap((c) => c.scenes).slice(0, 8);
  const assembled = {
    templateStyle: resolvedStyle,
    aspectRatio: resolvedRatio,
    planningProvider: activeProvider,
    title: blueprint?.title || cleanScriptString(prompt).split(/\s+/).slice(0, 6).join(' '),
    visualStoryboard: blueprint?.visualStoryboard || `A ${targetMinutes}-minute ${expandedChapters.length}-chapter film exploring ${cleanScriptString(prompt).slice(0, 120)}.`,
    visualDirection: blueprint?.visualDirection || {
      artStyle: resolvedStyle === 'story-mode'
        ? 'Original 2D cinematic illustration with expressive linework and painterly lighting'
        : 'Photorealistic documentary visuals',
      colorPalette: blueprint?.colorPalette || ['#38bdf8', '#f59e0b', '#0f172a'],
      recurringMotifs: blueprint?.visualDirection?.recurringMotifs || [],
    },
    recurringCharacters: Array.isArray(blueprint?.recurringCharacters) ? blueprint.recurringCharacters : [],
    voiceoverScript: fullScript,
    subtitles: fullScript,
    suggestedVoice: blueprint?.suggestedVoice || 'Charon',
    suggestedTone: blueprint?.suggestedTone || 'storytelling and narrative',
    soundDesign,
    globalStyle: blueprint?.globalStyle || { primaryColor: '#38bdf8', fontFamily: 'Inter, system-ui, sans-serif' },
    colorPalette: blueprint?.colorPalette || ['#38bdf8', '#f59e0b', '#0f172a'],
    totalChapters: expandedChapters.length,
    estimatedMinutes: targetMinutes,
    chapters: expandedChapters,
    scenes: previewScenes,
  };

  return assembled;
}

/**
 * AI Director: Supports both "motion-graphics" and "story-mode" templates.
 */
export async function directVideoPrompt({
  apiKey,
  cloudflareAccountId,
  cloudflareApiToken,
  planningProvider = 'gemini',
  prompt,
  durationSeconds = 15,
  isLongform = false,
  targetDurationMinutes = 5,
  templateStyle = 'motion-graphics',
  aspectRatio,
}) {
  const resolvedStyle = templateStyle === 'story-mode' ? 'story-mode' : 'motion-graphics';
  const resolvedRatio = aspectRatio || (resolvedStyle === 'story-mode' ? '9:16' : '16:9');

  const canUseCloudflare = Boolean(
    typeof cloudflareAccountId === 'string' &&
      cloudflareAccountId.trim() &&
      typeof cloudflareApiToken === 'string' &&
      cloudflareApiToken.trim()
  );
  const canUseGemini = Boolean(typeof apiKey === 'string' && apiKey.trim());
  const requestedMode = planningProvider === 'cloudflare'
    ? 'cloudflare'
    : planningProvider === 'hybrid'
      ? 'hybrid'
      : 'gemini';
  // In hybrid mode, save Gemini quota for voice + 1-2 images by planning with Cloudflare first when configured.
  const activeProvider =
    requestedMode === 'cloudflare'
      ? 'cloudflare'
      : requestedMode === 'hybrid'
        ? (canUseCloudflare ? 'cloudflare' : 'gemini')
        : 'gemini';

  if (isLongform) {
    return generateLongformDirectorPlan({
      activeProvider,
      requestedMode,
      apiKey,
      cloudflareAccountId,
      cloudflareApiToken,
      canUseGemini,
      canUseCloudflare,
      prompt,
      targetDurationMinutes,
      resolvedStyle,
      resolvedRatio,
    });
  }

  const systemInstruction =
    resolvedStyle === 'story-mode' ? buildStoryModeInstruction() : buildMotionGraphicsInstruction();

  const promptInput =
    resolvedStyle === 'story-mode'
      ? `Target Template: STORY MODE (${resolvedRatio}, ~${isLongform ? targetDurationMinutes + 'm' : durationSeconds + 's'}).\nUser Story Concept:\n"""${prompt}"""\nAuthor the voiceover, visualDirection, an optional small original cast only if useful, and ${isLongform ? '5 to 8' : '4 to 5'} sequential scenes. ${activeProvider !== 'gemini' && requestedMode !== 'hybrid' ? 'Use images for every scene; Remotion will animate the stills with camera movement and transitions.' : 'Choose at most one video/animation scene for the most dynamic turning point and use images for all other beats.'} Build scenes around distinct locations, actions, objects, and reveals; no presenter or avatar. Make narrationCue segments cover the voiceover in order.`
      : `Target Template: MOTION GRAPHICS (${resolvedRatio}, ~${durationSeconds} seconds).\nUser Direction:\n"""${prompt}"""\nAuthor 4 to 6 completely original, zero-template animated cuts tailored directly to THIS prompt and ${resolvedRatio} frame. Use "vector-canvas" (bespoke procedural SVG shapes & motion physics) and "motion-stage" (custom spatial UI, telemetry, typing inputs, or blur-to-sharp typography layers) — never repeat canned layouts or placeholder copy across cuts, and match every spoken phrase word-for-word.`;

  try {
    let rawText;
    let resolvedPlanningProvider = activeProvider;
    if (activeProvider === 'cloudflare') {
      rawText = await requestCloudflareDirector({
        accountId: cloudflareAccountId,
        apiToken: cloudflareApiToken,
        systemInstruction,
        promptInput,
      });
    } else {
      const client = new GoogleGenAI({ apiKey });
      let interaction;
      try {
        interaction = await client.interactions.create({
          model: DIRECTOR_MODEL,
          system_instruction: systemInstruction,
          input: promptInput,
          store: false,
        });
      } catch (primaryErr) {
        if (isProviderLimitError(primaryErr)) throw primaryErr;
        console.warn(`Primary model (${DIRECTOR_MODEL}) failed, retrying with ${FALLBACK_MODEL}:`, primaryErr.message);
        interaction = await client.interactions.create({
          model: FALLBACK_MODEL,
          system_instruction: systemInstruction,
          input: promptInput,
          store: false,
        });
      }
      rawText = extractInteractionText(interaction);
    }

    if (!rawText) {
      throw new Error(resolvedPlanningProvider === 'cloudflare'
        ? 'Cloudflare returned an empty planning response.'
        : 'Empty output from Gemini Interactions API');
    }

    const cleaned = extractDirectorJsonString(rawText);
    const parsed = JSON.parse(cleaned);
    parsed.templateStyle = resolvedStyle;
    parsed.aspectRatio = resolvedRatio;
    parsed.planningProvider = resolvedPlanningProvider;
    if (resolvedStyle === 'story-mode' && (!Array.isArray(parsed.scenes) || parsed.scenes.length === 0)) {
      throw new Error('Story Mode plan did not include any scenes');
    }
    if (resolvedPlanningProvider !== 'gemini' && requestedMode !== 'hybrid' && resolvedStyle === 'story-mode') {
      parsed.scenes = parsed.scenes.map((scene) =>
        scene && typeof scene === 'object' ? { ...scene, mediaType: 'image' } : scene
      );
    }
    if (parsed.voiceoverScript) {
      parsed.voiceoverScript = cleanScriptString(parsed.voiceoverScript);
    }
    if (!parsed.subtitles && parsed.voiceoverScript) {
      parsed.subtitles = parsed.voiceoverScript;
    }
    if (!parsed.soundDesign) {
      parsed.soundDesign = inferSoundDesignFromPrompt(prompt, resolvedStyle);
    }

    parsed.soundDesign.matchedTrack = matchAudioTrack(prompt, parsed.soundDesign);
    const planWithSceneImages = ensureSceneImagePrompts(parsed, prompt);
    return resolvedStyle === 'story-mode'
      ? prepareStoryPlan(planWithSceneImages)
      : planWithSceneImages;
  } catch (err) {
    if (requestedMode === 'hybrid') {
      const backupProvider = activeProvider === 'cloudflare' ? 'gemini' : 'cloudflare';
      const canFallback = backupProvider === 'gemini' ? canUseGemini : canUseCloudflare;
      if (canFallback) {
        console.warn(`Hybrid planning via ${activeProvider} failed (${err.message}); falling back to ${backupProvider}.`);
        return directVideoPrompt({
          apiKey,
          cloudflareAccountId,
          cloudflareApiToken,
          planningProvider: backupProvider,
          prompt,
          durationSeconds,
          isLongform,
          targetDurationMinutes,
          templateStyle,
          aspectRatio,
        });
      }
    }
    if (requestedMode === 'cloudflare' || requestedMode === 'hybrid' || isProviderLimitError(err)) throw err;
    console.warn('AI Director API call or parse failed, using dynamic fallback plan:', err.message);
    const fallbackPlan = createFallbackDirectorPlan(prompt, durationSeconds, resolvedStyle, resolvedRatio);
    const planWithSceneImages = ensureSceneImagePrompts(fallbackPlan, prompt);
    return resolvedStyle === 'story-mode'
      ? prepareStoryPlan(planWithSceneImages)
      : planWithSceneImages;
  }
}

function cleanScriptString(str) {
  if (!str) return '';
  const text = Array.isArray(str)
    ? str.map((item) => (typeof item === 'string' ? item : item?.text || '')).filter(Boolean).join(' ')
    : typeof str === 'object'
      ? normalizeCloudflareDirectorText(str)
      : String(str);
  return text
    .replace(/^(Narrator|Voiceover|Voice|Speaker|Audio):\s*/i, '')
    .replace(/^["']|["']$/g, '')
    .replace(/^(Make a video|Create a video|This video is about|A video about)\s+/i, '')
    .trim();
}

function inferSoundDesignFromPrompt(prompt, templateStyle) {
  if (templateStyle === 'story-mode') {
    return {
      genre: 'cinematic',
      moodDescription: 'Warm poignant piano & gentle orchestral strings supporting the narrative',
      tempoBpm: 85,
      scale: 'minor',
      beatStyle: 'cinematic-pulse',
    };
  }
  if (/rap|trap|hiphop|808|drill|hype|beat|nasty\s*c/i.test(prompt)) {
    return {
      genre: 'trap',
      moodDescription: 'Punchy 808 sub-bass with rapid hi-hat rolls and dark synth texture',
      tempoBpm: 88,
      scale: 'minor',
      beatStyle: 'trap-pulse',
    };
  }
  if (/tech|ai|code|software|cyber|future|robot/i.test(prompt)) {
    return {
      genre: 'synthwave',
      moodDescription: 'Driving analog synth basslines and electric neon arpeggios',
      tempoBpm: 120,
      scale: 'minor',
      beatStyle: 'synth-arpeggio',
    };
  }
  if (/paris|travel|living|coffee|morning|vlog|relax|chill|quiet|cozy|life|food|farm/i.test(prompt)) {
    return {
      genre: 'lofi',
      moodDescription: 'Warm vintage acoustic chords, subtle groove, and bright harmonic warmth',
      tempoBpm: 84,
      scale: 'major',
      beatStyle: 'lofi-groove',
    };
  }
  return {
    genre: 'inspiring',
    moodDescription: 'Uplifting modern piano chords and crisp rhythmic percussion',
    tempoBpm: 105,
    scale: 'major',
    beatStyle: 'piano-melody',
  };
}

function createFallbackDirectorPlan(prompt, durationSeconds, templateStyle = 'motion-graphics', aspectRatio = '16:9') {
  const cleanPrompt = cleanScriptString(prompt);
  const quoteMatch = prompt.match(/["“']([^"”']{15,})["”']/);
  const soundDesign = inferSoundDesignFromPrompt(prompt, templateStyle);
  soundDesign.matchedTrack = matchAudioTrack(prompt, soundDesign);

  if (templateStyle === 'story-mode') {
    const shortTopic = cleanPrompt.split(/\s+/).slice(0, 6).join(' ') || 'A Quiet Promise';
    const storyScript = quoteMatch ? quoteMatch[1] : cleanPrompt;

    return {
      templateStyle: 'story-mode',
      aspectRatio,
      title: shortTopic,
      visualDirection: {
        artStyle: 'Original 2D cinematic illustration with expressive linework, tactile colors, memorable environments, meaningful objects, and painterly light',
        colorPalette: ['#fde047', '#f59e0b', '#38bdf8'],
        recurringMotifs: ['a meaningful story object', 'warm light shifting toward twilight'],
      },
      visualStoryboard: `A five-beat cinematic short about "${shortTopic}": establish the world, show a meaningful action, introduce an obstacle, reveal the turning point, and finish with a visible change in the environment or story object.`,
      voiceoverScript: storyScript,
      subtitles: storyScript,
      suggestedVoice: 'Aoede',
      suggestedTone: 'storytelling and narrative',
      soundDesign,
      globalStyle: { primaryColor: '#fde047', fontFamily: 'Inter, system-ui, sans-serif' },
      colorPalette: ['#fde047', '#f59e0b', '#38bdf8'],
      scenes: [
        {
          durationRatio: 1,
          layout: 'story-frame',
          mediaType: 'image',
          narrationCue: 'Opening hook introducing the story world.',
          sceneDescription: 'Wide establishing view of a location shaped by the story concept, with one meaningful object anchoring the composition.',
          shotType: 'wide establishing shot',
          imagePrompt: `Original 2D cinematic establishing shot for: ${cleanPrompt}. Show a richly staged environment and its distinctive story-significant object; prioritize the place, atmosphere, and visual details over a person. Warm cinematic light.`,
          motionPrompt: `Drift through the location toward the story-significant object as light and environmental details shift.`,
          transition: { type: 'cross-dissolve', durationFrames: 14 },
          canvas: { mode: 'story-cinema', background: '#050609', textColor: '#ffffff', accentColor: '#fde047', backdropArtwork: 'abstract-waves' },
          decorations: { cameraMotion: 'slow-zoom-in' },
          elements: [],
        },
        {
          durationRatio: 1,
          layout: 'story-frame',
          mediaType: 'image',
          narrationCue: 'Developing moment showing daily life and subtle connection.',
          sceneDescription: 'A person interacts with the story-significant object in a wider environmental shot; the action and setting carry the beat.',
          shotType: 'environmental medium shot',
          imagePrompt: `Original 2D cinematic scene for: ${cleanPrompt}. Show a person in context interacting with the meaningful object; make the gesture and surrounding environment more prominent than the face.`,
          transition: { type: 'cross-dissolve', durationFrames: 14 },
          canvas: { mode: 'story-cinema', background: '#0a0f1d', textColor: '#ffffff', accentColor: '#fde047', backdropArtwork: 'abstract-waves' },
          decorations: { cameraMotion: 'pan-right' },
          elements: [],
        },
        {
          durationRatio: 1,
          layout: 'story-frame',
          mediaType: 'video',
          narrationCue: 'The obstacle becomes impossible to ignore.',
          sceneDescription: 'A sudden obstacle changes the environment or disrupts the meaningful object; show the consequence in a clear, wide composition.',
          shotType: 'wide action reveal',
          imagePrompt: `Original 2D cinematic action frame for: ${cleanPrompt}. Show the meaningful object or environment changing unexpectedly, with any people small and integrated into the scene.`,
          motionPrompt: `The meaningful object or environment changes unexpectedly; let the consequence unfold visibly, then move the camera to reveal what has changed.`,
          transition: { type: 'slide-push-left', durationFrames: 14 },
          canvas: { mode: 'story-cinema', background: '#080b14', textColor: '#ffffff', accentColor: '#fde047', backdropArtwork: 'abstract-waves' },
          decorations: { cameraMotion: 'pan-left' },
          elements: [],
        },
        {
          durationRatio: 1,
          layout: 'story-frame',
          mediaType: 'image',
          narrationCue: 'A visual turning point begins to change what seemed impossible.',
          sceneDescription: 'A new approach begins to change the situation; frame the action and its visible effect on the object or surroundings.',
          shotType: 'dynamic environmental shot',
          imagePrompt: `Original 2D cinematic turning-point frame for: ${cleanPrompt}. Show a decisive action beside the story-significant object and the beginning of a visible change. Strong composition, expressive lighting, purposeful environment detail.`,
          transition: { type: 'zoom-through', durationFrames: 14 },
          canvas: { mode: 'story-cinema', background: '#080b14', textColor: '#ffffff', accentColor: '#fde047', backdropArtwork: 'abstract-waves' },
          decorations: { cameraMotion: 'slow-zoom-in' },
          elements: [],
        },
        {
          durationRatio: 1,
          layout: 'story-frame',
          mediaType: 'video',
          narrationCue: 'The final wide shot reveals what changed.',
          sceneDescription: 'A wide resolution reveals how the location or meaningful object has changed.',
          shotType: 'wide closing shot',
          imagePrompt: `Original 2D cinematic closing frame for: ${cleanPrompt}. Wide view of the story object in its changed state; the environment shows a clear visual payoff. Warm evening light and a satisfying final composition.`,
          motionPrompt: `Let the environment settle as the camera drifts back to reveal the changed story object and the complete visual payoff.`,
          transition: { type: 'fade-black', durationFrames: 16 },
          canvas: { mode: 'story-cinema', background: '#050609', textColor: '#ffffff', accentColor: '#fde047', backdropArtwork: 'abstract-waves' },
          decorations: { cameraMotion: 'gentle-drift' },
          elements: [],
        },
      ],
    };
  }

  // MOTION GRAPHICS FALLBACK (Preserving our vibrant Motion Graphics template + AI image slots!)
  const isParis = /paris|france|seine|cafe|espresso|bistro/i.test(prompt);
  const isTech = /tech|ai|code|software|cyber|future/i.test(prompt);
  const isMusic = /nasty\s*c|rap|hiphop|durban|beat|808|drill/i.test(prompt);
  const isGrowthOrBiz = /business|job|farm|develop|growth|impact|climate|health|school/i.test(prompt);

  if (isParis) {
    const script = quoteMatch
      ? quoteMatch[1]
      : 'Paris is never just a destination. It is a morning espresso on a quiet corner, warm sunlight across old stone, and the art of turning every ordinary walk into something unforgettable.';

    return {
      templateStyle: 'motion-graphics',
      aspectRatio,
      title: 'Living in Paris',
      visualStoryboard:
        'High-contrast editorial motion graphics with AI illustrations: vibrant coral word cascades & floating Paris medallions, horizontal wipe to studio-white espresso showcase, editorial floating cards, and chevron reveal.',
      voiceoverScript: script,
      subtitles: script,
      suggestedVoice: 'Aoede',
      suggestedTone: 'warm and conversational',
      soundDesign,
      globalStyle: { primaryColor: '#e11d48', fontFamily: 'Inter, system-ui, sans-serif' },
      colorPalette: ['#e11d48', '#f59e0b', '#0f172a'],
      scenes: [
        {
          durationRatio: 1,
          layout: 'bubble-stage',
          sceneDescription: 'Vibrant coral-crimson background with words popping in staircase rhythm beside floating Parisian portrait & icon medallions.',
          canvas: { mode: 'vibrant', background: 'linear-gradient(135deg, #f43f5e 0%, #be123c 100%)', textColor: '#ffffff', accentColor: '#fde047' },
          decorations: { cameraMotion: 'push' },
          elements: [
            { type: 'word-cascade', content: 'What if every morning felt like art?', highlightWord: 'art?', staggerStyle: 'staircase' },
            {
              type: 'bubble-cluster',
              bubbles: [
                { artwork: 'eiffel-paris', imagePrompt: 'Stylish traveler smiling with golden hour Eiffel Tower behind, editorial portrait photo', size: 'lg', x: 78, y: 34, bgColor: '#fef3c7' },
                { artwork: 'cafe-espresso', size: 'md', x: 68, y: 66, bgColor: '#ffffff' },
                { artwork: 'compass-journey', size: 'sm', x: 86, y: 68, bgColor: '#fde047' },
              ],
            },
          ],
        },
        {
          durationRatio: 1,
          layout: 'centered',
          sceneDescription: 'Curtain wipe into crisp studio white split canvas pairing bold typography with rich Parisian cafe photography/artwork.',
          transition: { type: 'curtain-wipe-left', color: '#f59e0b', durationFrames: 14 },
          canvas: { mode: 'light', background: '#ffffff', textColor: '#0f172a', accentColor: '#e11d48', secondaryColor: '#f59e0b' },
          decorations: { cameraMotion: 'pan-right' },
          elements: [
            {
              type: 'split-showcase',
              align: 'media-right',
              kicker: 'Start the morning slowly',
              content: 'Coffee & Cobblestones',
              subcontent: 'Where ordinary routines turn into quiet rituals.',
              artwork: 'cafe-espresso',
              imagePrompt: 'Warm Parisian bistro table with espresso cup and fresh golden croissant in morning sunlight, clean editorial photography',
            },
          ],
        },
        {
          durationRatio: 1,
          layout: 'card-wave',
          sceneDescription: 'Editorial cream canvas with contrasting headline and three framed visual Paris showcase cards.',
          transition: { type: 'slide-push-up', color: '#be123c', durationFrames: 14 },
          canvas: { mode: 'editorial', background: '#faf6f0', textColor: '#1c1917', accentColor: '#e11d48', secondaryColor: '#d97706' },
          decorations: { cameraMotion: 'pull' },
          elements: [
            { type: 'kinetic-contrast', content: 'EVERY CORNER', kicker: 'Holds a quiet story', kickerPosition: 'bottom', kickerColor: '#e11d48' },
            {
              type: 'floating-cards',
              cards: [
                { title: 'Seine Walks', caption: 'Golden reflections along the river', artwork: 'eiffel-paris', accentColor: '#e11d48' },
                { title: 'Corner Bistros', caption: 'Fresh croissants & warm espresso', artwork: 'cafe-espresso', accentColor: '#d97706' },
                { title: 'Twilight Views', caption: 'City lights across old rooftops', artwork: 'city-horizon', accentColor: '#0f172a' },
              ],
            },
          ],
        },
        {
          durationRatio: 1,
          layout: 'centered',
          sceneDescription: 'Chevron open transition into atmospheric blurred Eiffel sunset closing statement.',
          transition: { type: 'chevron-open', color: '#e11d48', durationFrames: 14 },
          canvas: { mode: 'blur-backdrop', background: '#1c1917', textColor: '#ffffff', accentColor: '#fbbf24', backdropArtwork: 'eiffel-paris' },
          decorations: { cameraMotion: 'push' },
          elements: [
            { type: 'hero-statement', content: 'Paris stays with you', subcontent: 'Long after you walk home.', styleVariant: 'wide-cinematic' },
          ],
        },
      ],
    };
  }

  const words = cleanPrompt.split(/\s+/).filter(Boolean);
  const shortTopic = words.slice(0, 5).join(' ') || 'Design Your Focus';
  const script = quoteMatch ? quoteMatch[1] : cleanPrompt;
  const accent = isTech ? '#3b82f6' : isMusic ? '#a855f7' : isGrowthOrBiz ? '#10b981' : '#ef4444';
  const secondaryAccent = isTech ? '#06b6d4' : isMusic ? '#ec4899' : isGrowthOrBiz ? '#f59e0b' : '#f97316';
  const keyWords = extractSpokenKeywords(cleanPrompt);
  const focusKeyword = keyWords[0] || words[words.length - 1] || 'Focus';
  const secondKeyword = keyWords[1] || words[Math.min(1, words.length - 1)] || 'Clarity';
  const splitHalf = Math.max(2, Math.floor(words.length / 2));
  const topHalf = words.slice(0, splitHalf).join(' ') || shortTopic;
  const bottomHalf = words.slice(splitHalf).join(' ') || 'built with intention.';

  return {
    templateStyle: 'motion-graphics',
    aspectRatio,
    title: shortTopic,
    visualStoryboard:
      `Bespoke Apple-style & minimalist generative Motion Graphics system tailored specifically for "${shortTopic}" (${aspectRatio}).`,
    voiceoverScript: script,
    subtitles: script,
    suggestedVoice: isMusic ? 'Charon' : 'Puck',
    suggestedTone: isMusic ? 'storytelling and narrative' : 'warm and conversational',
    soundDesign,
    globalStyle: { primaryColor: accent, fontFamily: 'Inter, system-ui, sans-serif' },
    colorPalette: [accent, secondaryAccent, '#090b10'],
    scenes: alignNarrationToScenes(
      [
        {
          durationRatio: 1,
          layout: 'centered',
          sceneDescription: `Studio light blur-cascade kinetic reveal opening "${shortTopic}".`,
          canvas: { mode: 'studio-light', background: '#f3f4f6', textColor: '#111827', accentColor: accent, haloRings: true },
          decorations: { cameraMotion: 'push' },
          elements: [
            {
              type: 'motion-stage',
              arrangement: 'center-stack',
              layers: [
                {
                  kind: 'headline',
                  kicker: focusKeyword.toUpperCase(),
                  text: shortTopic,
                  highlightWord: words[words.length - 1] || focusKeyword,
                  revealStyle: 'blur-cascade',
                  size: 'xl',
                },
              ],
            },
          ],
        },
        {
          durationRatio: 1,
          layout: 'centered',
          sceneDescription: `Deep obsidian bespoke signal/trajectory composition illustrating ${focusKeyword}.`,
          transition: { type: 'cross-dissolve', durationFrames: 12 },
          canvas: {
            mode: 'obsidian-glow',
            background: '#090b10',
            textColor: '#ffffff',
            accentColor: accent,
            secondaryColor: secondaryAccent,
            ambientOrbs: [{ x: 50, y: 48, radius: 520, color: accent, opacity: 0.28 }],
          },
          decorations: { cameraMotion: 'slow-zoom-in' },
          elements: [
            {
              type: 'vector-canvas',
              topText: topHalf,
              bottomText: `${focusKeyword} -> ${secondKeyword}`,
              highlightWord: focusKeyword,
              viewBox: '0 0 800 460',
              shapes: [
                { kind: 'path', d: 'M140 280 C 260 120, 520 340, 660 150', stroke: 'accent', strokeWidth: 4, fill: 'none', glow: true, animate: { entry: 'draw', loop: 'dash-flow', duration: 24 } },
                { kind: 'circle', cx: 140, cy: 280, r: 16, fill: 'paper', stroke: 'accent', strokeWidth: 4, animate: { entry: 'spring-pop', delay: 2 } },
                { kind: 'circle', cx: 400, cy: 225, r: 22, fill: 'accent', glow: true, animate: { entry: 'spring-pop', delay: 8, loop: 'pulse', amplitude: 10 } },
                { kind: 'circle', cx: 660, cy: 150, r: 28, fill: 'none', stroke: 'secondary', strokeWidth: 3, animate: { entry: 'spring-pop', delay: 14, loop: 'orbit', orbitRadius: 12 } },
              ],
            },
          ],
        },
        {
          durationRatio: 1,
          layout: 'centered',
          sceneDescription: `Drafting grid custom workspace panel tracking ${secondKeyword} in real time.`,
          transition: { type: 'slide-push-up', durationFrames: 12 },
          canvas: { mode: 'drafting-grid', background: '#ececee', textColor: '#111827', accentColor: accent, gridSize: 80 },
          decorations: { cameraMotion: 'drift' },
          elements: [
            {
              type: 'motion-stage',
              arrangement: aspectRatio === '9:16' ? 'center-stack' : 'split-horizontal',
              tilt3d: { rotateX: 3, rotateY: -6 },
              layers: [
                {
                  kind: 'glass-panel',
                  title: shortTopic,
                  badge: focusKeyword.toUpperCase(),
                  glow: true,
                  layers: [
                    { kind: 'sparkline', label: `${secondKeyword} trajectory`, valueText: 'Live', points: [16, 26, 24, 48, 62, 88] },
                    { kind: 'stat-bar', label: focusKeyword, valueText: 'Aligned', targetPercent: 86, styleVariant: 'pill-slider' },
                  ],
                },
              ],
            },
          ],
        },
        {
          durationRatio: 1,
          layout: 'centered',
          sceneDescription: `Minimalist dark closing stage locking in "${bottomHalf}".`,
          transition: { type: 'zoom-through', durationFrames: 12 },
          canvas: { mode: 'dark', background: '#090b10', textColor: '#ffffff', accentColor: secondaryAccent },
          decorations: { cameraMotion: 'pull' },
          elements: [
            {
              type: 'motion-stage',
              arrangement: 'center-stack',
              layers: [
                { kind: 'typing-bar', text: shortTopic, badge: secondKeyword },
                { kind: 'headline', text: bottomHalf, highlightWord: words[words.length - 1] || secondKeyword, revealStyle: 'tracking-settle', size: 'lg', delayFrames: 6 },
              ],
            },
          ],
        },
      ],
      script
    ),
  };
}
