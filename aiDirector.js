import { GoogleGenAI } from '@google/genai';
import { matchAudioTrack } from './audioLibrary.js';
import { prepareStoryPlan } from './storyMode.js';

const DIRECTOR_MODEL = 'gemini-3.8-flash';
const FALLBACK_MODEL = 'gemini-3.5-flash';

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

function buildMotionGraphicsInstruction() {
  return `You are an elite motion-graphics film director crafting fast-paced, broadcast-grade visual explainers and editorial reels (think Apple keynotes, Vox explainers, brand films with rich imagery, characters, and animated graphics).

SELECTED TEMPLATE: "motion-graphics"

STRICT RULES:
1. VOICEOVER SCRIPT:
   - Extract or write ONLY natural spoken narration.
   - NEVER include meta-instructions ("make a video", "narrator says", "show white background").
   - If the prompt includes exact quoted dialogue, polish and keep those spoken words cleanly.

2. HIGH-CONTRAST EDITORIAL CUTS (NO DARK SLIDE TEMPLATES):
   - Generate 4 to 7 fast-moving visual cuts (scenes) matching the beat of the narration (~2 to 4s per cut).
   - Alternate ` + '`canvas.mode`' + ` across cuts:
     * "light": Crisp studio white (#ffffff) with dark ink (#0f172a) and punchy color accent.
     * "vibrant": Bold saturated color block ("linear-gradient(135deg, #f43f5e 0%, #dc2626 100%)", cobalt "#2563eb", emerald "#059669", amber "#d97706") with contrasting typography.
     * "editorial": Warm cream/sand ("#faf6f0") with charcoal typography (#1c1917).
     * "blur-backdrop": Rich Gaussian-blurred atmospheric artwork (` + '`backdropArtwork`' + `) behind centered text.
     * "dark": Deep obsidian (#090d16) only where dramatic contrast belongs.
   - Never use the same canvas mode or layout twice in a row!

3. REAL MOTION-GRAPHICS TRANSITIONS:
   Set ` + '`transition.type`' + ` on scenes 2+:
   "curtain-wipe-left" | "curtain-wipe-up" | "chevron-open" | "circle-iris" | "slide-push-left" | "slide-push-up" | "zoom-through" | "cross-dissolve"

4. RICH ELEMENTS WITH BESPOKE AI IMAGES, CHARACTERS & ANIMATIONS:
   You CAN include ` + '`imagePrompt`' + ` on elements/cards/bubbles to generate bespoke editorial photos or stylized 3D/illustrated characters seamlessly inside Motion Graphics! Always also include a fallback ` + '`artwork`' + ` key:
   - "word-cascade": { type: "word-cascade", content: "What if every street told a story?", highlightWord: "story?", staggerStyle: "staircase" | "inline" | "punch" }
   - "split-showcase": { type: "split-showcase", align: "media-left" | "media-right", kicker: "Lead line", content: "Big Punchline", subcontent: "Supporting detail", artwork: "<artworkKey>", imagePrompt: "<Optional: Crisp studio subject photo or stylized character illustration matching this beat>" }
   - "character-spotlight": { type: "character-spotlight", characterName: "Character/Subject Name", content: "Short visual callout", artwork: "character-hero", imagePrompt: "<Optional: Expressive 3D/editorial character portrait on clean background>" }
   - "kinetic-contrast": { type: "kinetic-contrast", kicker: "Smaller contrast line", content: "GIANT HEADLINE", kickerPosition: "top" | "bottom" }
   - "orbital-badge": { type: "orbital-badge", content: "CURVED RING TITLE", artwork: "<artworkKey>" }
   - "floating-cards": { type: "floating-cards", cards: [{ title: "Card Title", caption: "Short detail", artwork: "<artworkKey>", imagePrompt: "<Optional crisp visual prompt for this card>", accentColor: "#ef233c" }] }
   - "bubble-cluster": { type: "bubble-cluster", bubbles: [{ artwork: "<artworkKey>", imagePrompt: "<Optional portrait or object>", size: "lg" | "md" | "sm", x: 74, y: 36, bgColor: "#fde047" }] }
   - "hero-statement": { type: "hero-statement", content: "Single Word or Wide Punchline", styleVariant: "soft-fade-word" | "wide-cinematic" }
   - "audio-visualizer": ONLY if prompt is about music, DJing, beats, rap, or audio production!

5. VALID FALLBACK ARTWORK KEYS:
   "eiffel-paris" | "cafe-espresso" | "globe-earth" | "city-horizon" | "sprout-harvest" | "neural-circuit" | "rocket-launch" | "vinyl-sound" | "mountain-peak" | "compass-journey" | "heart-community" | "checkmark-seal" | "abstract-waves" | "camera-lens" | "character-hero"

RETURN ONLY VALID JSON:
{
  "templateStyle": "motion-graphics",
  "title": "<Punchy 3-6 word title>",
  "visualStoryboard": "<Plain summary of visual arc, transitions, images & characters>",
  "voiceoverScript": "<Pure spoken narration only>",
  "subtitles": "<Same clean narration text>",
  "suggestedVoice": "Charon" | "Puck" | "Kore" | "Aoede" | "Leda" | "Fenrir" | "Orus" | "Zephyr",
  "suggestedTone": "warm and conversational" | "storytelling and narrative" | "energetic and excited" | "calm and relaxed" | "dramatic and intense",
  "soundDesign": {
    "genre": "lofi" | "cinematic" | "inspiring" | "synthwave" | "trap",
    "moodDescription": "<Describe instrumentation & vibe>",
    "tempoBpm": 95,
    "scale": "major" | "minor",
    "beatStyle": "lofi-groove" | "cinematic-pulse" | "piano-melody" | "synth-arpeggio" | "trap-pulse"
  },
  "globalStyle": { "primaryColor": "<Hex>", "fontFamily": "Inter, system-ui, sans-serif" },
  "colorPalette": ["<Hex 1>", "<Hex 2>", "<Hex 3>"],
  "scenes": [ ... ]
}`;
}

function buildStoryModeInstruction() {
  return `You are a story-first animated-series writer, storyboard artist, character designer, and editor.

SELECTED TEMPLATE: "story-mode"
Create a complete visual story for vertical or widescreen video. Default to an original 2D animated-series treatment: bold expressive linework, flat cel colors, distinctive silhouettes, readable facial acting, cinematic shot/reverse-shot coverage, and detailed painted environments. A story may use a recurring original cast, meaningful props, and locations. Never reproduce or name characters, designs, scenes, or distinctive elements from an existing show or film.
If the user's concept names an existing show or recognizable character, preserve only the broad non-identifying premise and invent an original cast, setting, and plot details.

STRICT RULES:
1. STORY & SPOKEN NARRATION:
   - Turn the concept into a concise story with a clear opening, progression, turning point, and payoff.
   - Keep "voiceoverScript" as spoken words only. Divide it into exact, consecutive "narrationCue" segments across the scenes; do not paraphrase, skip, or repeat words.
   - Write dialogue or narration that gives characters a reason to react, move, and interact; avoid generic narration that could fit any story.

2. VISUAL DIRECTION:
   - Set "visualDirection.artStyle", "visualDirection.colorPalette", and 2 to 5 "visualDirection.recurringMotifs" that make the whole film feel connected.
   - For character-driven stories, create 1 to 4 distinct original recurring characters. Give each a stable name, id, facial/hair/clothing details, silhouette, and personality cues in "visualDescription". These details will be used to create private model-sheet references for consistency; the sheets are references, not shots in the finished film.
   - Add each scene's participating cast by name in "characters". Do not put a character in every scene if the beat is better told through a location, object, or reaction shot.

3. STORYBOARD AND MEDIA CHOICE (5 to 8 sequential scenes):
   - Every scene must move the story forward with a distinct event, character choice, reaction, reveal, or consequence. Include establishing views, two-shots, over-the-shoulder dialogue, expressive reaction close-ups, and action coverage; vary shot size and angle with intent.
   - Choose "mediaType" independently for each scene: "image" for a deliberate held beat; "video" for continuous character/action performance; "animation" for visibly animated 2D acting or designed movement. For character-led stories, aim for moving media in most beats and reserve stills for purposeful pauses or establishing images.
   - Every scene needs a unique "imagePrompt" keyframe. For "video" and "animation", also provide a concrete "motionPrompt" with character gestures, facial reactions, body movement, and camera motion; for "animation", provide an "animationStyle".
   - Stage characters inside story events and environments. Close-ups and reaction shots are useful when motivated, but do not make a run of isolated portraits or a talking-avatar slideshow.
   - Keep each recurring character's appearance stable from beat to beat; describe the exact shot, cast, acting beat, and background in every image prompt.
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
    "artStyle": "Original 2D animation with expressive linework, cel colors, distinctive silhouettes, and cinematic backgrounds",
    "colorPalette": ["<Hex>", "<Hex>", "<Hex>"],
    "recurringMotifs": ["<Visual motif>", "<Story object or location>"]
  },
  "recurringCharacters": [
    { "id": "<stable-id>", "name": "<Original character name>", "visualDescription": "<Stable face, hair, clothing, silhouette, and personality cues>" }
  ],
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
      "characters": ["<Character name>"],
      "narrationCue": "<Exact consecutive voiceover excerpt>",
      "mediaType": "image",
      "sceneDescription": "<Story event, place, and composition>",
      "imagePrompt": "<Specific image prompt for this story beat>",
      "motionPrompt": "<Only for video or animation: visible action and camera move>",
      "animationStyle": "<Only for animation: visual animation treatment>",
      "transition": { "type": "cross-dissolve", "durationFrames": 14 },
      "canvas": { "mode": "story-cinema", "background": "#050609", "textColor": "#ffffff", "accentColor": "#fde047", "backdropArtwork": "abstract-waves" },
      "decorations": { "cameraMotion": "slow-zoom-in" },
      "elements": []
    }
  ]
}`;
}

/**
 * AI Director: Supports both "motion-graphics" and "story-mode" templates.
 */
export async function directVideoPrompt({
  apiKey,
  prompt,
  durationSeconds = 15,
  isLongform = false,
  targetDurationMinutes = 5,
  templateStyle = 'motion-graphics',
  aspectRatio,
}) {
  const client = new GoogleGenAI({ apiKey });
  const resolvedStyle = templateStyle === 'story-mode' ? 'story-mode' : 'motion-graphics';
  const resolvedRatio = aspectRatio || (resolvedStyle === 'story-mode' ? '9:16' : '16:9');

  const systemInstruction =
    resolvedStyle === 'story-mode' ? buildStoryModeInstruction() : buildMotionGraphicsInstruction();

  const promptInput =
    resolvedStyle === 'story-mode'
      ? `Target Template: STORY MODE (${resolvedRatio}, ~${isLongform ? targetDurationMinutes + 'm' : durationSeconds + 's'}).\nUser Story Concept:\n"""${prompt}"""\nAuthor the voiceover, visualDirection, a small consistent original cast when useful, and 5 to 8 sequential scenes. Use image/video/animation choices that fit each beat, favor moving character performances for dialogue/action scenes, and make narrationCue segments cover the voiceover in order.`
      : isLongform
      ? `Target Template: MOTION GRAPHICS (${resolvedRatio}, ~${targetDurationMinutes} minutes).\nUser Direction:\n"""${prompt}"""\nAuthor a multi-chapter documentary script and dynamic high-contrast motion-graphics scenes with bespoke imagePrompts and transitions.`
      : `Target Template: MOTION GRAPHICS (${resolvedRatio}, ~${durationSeconds} seconds).\nUser Direction:\n"""${prompt}"""\nAuthor 4 to 7 bespoke high-contrast motion-graphics cuts with geometric wipe/chevron transitions, characters/images where impactful, and pure spoken script.`;

  try {
    let interaction;
    try {
      interaction = await client.interactions.create({
        model: DIRECTOR_MODEL,
        system_instruction: systemInstruction,
        input: promptInput,
        store: false,
      });
    } catch (primaryErr) {
      console.warn(`Primary model (${DIRECTOR_MODEL}) failed, retrying with ${FALLBACK_MODEL}:`, primaryErr.message);
      interaction = await client.interactions.create({
        model: FALLBACK_MODEL,
        system_instruction: systemInstruction,
        input: promptInput,
        store: false,
      });
    }

    const rawText = extractInteractionText(interaction);
    if (!rawText) {
      throw new Error('Empty output from Gemini Interactions API');
    }

    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();

    const parsed = JSON.parse(cleaned);
    parsed.templateStyle = resolvedStyle;
    parsed.aspectRatio = resolvedRatio;
    if (resolvedStyle === 'story-mode' && (!Array.isArray(parsed.scenes) || parsed.scenes.length === 0)) {
      throw new Error('Story Mode plan did not include any scenes');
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
    return resolvedStyle === 'story-mode' ? prepareStoryPlan(parsed) : parsed;
  } catch (err) {
    console.warn('AI Director API call or parse failed, using dynamic fallback plan:', err.message);
    const fallbackPlan = createFallbackDirectorPlan(prompt, durationSeconds, resolvedStyle, resolvedRatio);
    return resolvedStyle === 'story-mode' ? prepareStoryPlan(fallbackPlan) : fallbackPlan;
  }
}

function cleanScriptString(str) {
  if (!str) return '';
  return str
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
    const storyScript = quoteMatch
      ? quoteMatch[1]
      : `${cleanPrompt}. Through every season that followed, patience and kindness reshaped every room they entered.`;

    return {
      templateStyle: 'story-mode',
      aspectRatio,
      title: shortTopic,
      visualDirection: {
        artStyle: 'Original 2D animated series look, bold expressive linework, flat cel colors, distinctive silhouettes, painterly backgrounds, and cinematic shot composition',
        colorPalette: ['#fde047', '#f59e0b', '#38bdf8'],
        recurringMotifs: ['a meaningful story object', 'warm light shifting toward twilight'],
      },
      visualStoryboard: `A five-beat cinematic animated short exploring "${shortTopic}": establish the world, show the protagonist taking action, introduce an obstacle, reveal an emotional turning point, and finish on a visible payoff.`,
      voiceoverScript: storyScript,
      subtitles: storyScript,
      recurringCharacters: [
        {
          id: 'mara',
          name: 'Mara',
          visualDescription: 'A young adult with a short dark curly haircut, an ochre jacket, a cream shirt, and a compact, expressive silhouette; alert eyes and quick hand gestures.',
        },
        {
          id: 'ren',
          name: 'Ren',
          visualDescription: 'A young adult with long braids tied back, a deep teal coat, and a tall relaxed silhouette; warm eyes and measured, reassuring gestures.',
        },
      ],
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
          characters: [],
          narrationCue: 'Opening hook introducing the story world.',
          sceneDescription: 'Wide establishing view of the location and the story-significant object before Mara and Ren arrive.',
          shotType: 'wide establishing shot',
          imagePrompt: `Original 2D animated establishing shot for: ${cleanPrompt}. A story-significant object anchors a richly staged environment; hold an open area where Mara and Ren can enter in the next beat. Warm cinematic light.`,
          motionPrompt: `Drift through the location toward the story-significant object as light and environmental details shift.`,
          transition: { type: 'cross-dissolve', durationFrames: 14 },
          canvas: { mode: 'story-cinema', background: '#050609', textColor: '#ffffff', accentColor: '#fde047', backdropArtwork: 'abstract-waves' },
          decorations: { cameraMotion: 'slow-zoom-in' },
          elements: [],
        },
        {
          durationRatio: 1,
          layout: 'story-frame',
          mediaType: 'animation',
          characters: ['Mara', 'Ren'],
          narrationCue: 'Developing moment showing daily life and subtle connection.',
          sceneDescription: 'Mara and Ren work together with the story-significant object, revealing their different personalities through gestures.',
          shotType: 'medium two-shot',
          imagePrompt: `Original 2D animated medium two-shot for: ${cleanPrompt}. Mara, a young adult with short dark curls and an ochre jacket, and Ren, a young adult with tied-back braids and a deep teal coat, work together with the meaningful object. Clear expressions, hands, and environment.`,
          motionPrompt: `Mara reaches for the object; Ren reacts, gestures a better idea, and they work together. Use clear facial acting and a gentle camera track.`,
          animationStyle: 'Expressive hand-drawn 2D acting, bold linework, and flat cel shading.',
          transition: { type: 'cross-dissolve', durationFrames: 14 },
          canvas: { mode: 'story-cinema', background: '#0a0f1d', textColor: '#ffffff', accentColor: '#fde047', backdropArtwork: 'abstract-waves' },
          decorations: { cameraMotion: 'pan-right' },
          elements: [],
        },
        {
          durationRatio: 1,
          layout: 'story-frame',
          mediaType: 'video',
          characters: ['Mara', 'Ren'],
          narrationCue: 'The obstacle becomes impossible to ignore.',
          sceneDescription: 'A sudden obstacle interrupts the work; Mara reacts sharply while Ren looks for another way forward.',
          shotType: 'over-the-shoulder reaction shot',
          imagePrompt: `Original 2D animated reaction shot for: ${cleanPrompt}. Over Mara's shoulder, show the object or plan going wrong in the environment and Ren reacting in the background. Strong readable expressions; do not make a portrait.`,
          motionPrompt: `The object suddenly fails or changes; Mara recoils and Ren turns toward the consequence. Hold the reaction, then make a short pan to reveal what went wrong.`,
          transition: { type: 'slide-push-left', durationFrames: 14 },
          canvas: { mode: 'story-cinema', background: '#080b14', textColor: '#ffffff', accentColor: '#fde047', backdropArtwork: 'abstract-waves' },
          decorations: { cameraMotion: 'pan-left' },
          elements: [],
        },
        {
          durationRatio: 1,
          layout: 'story-frame',
          mediaType: 'animation',
          characters: ['Mara', 'Ren'],
          animationStyle: 'Stylized object transformation with hand-crafted, tactile movement',
          narrationCue: 'A visual turning point begins to change what seemed impossible.',
          sceneDescription: 'Mara and Ren find a new approach and begin a coordinated attempt to change the situation.',
          shotType: 'dynamic medium shot',
          imagePrompt: `Original 2D animated turning-point frame for: ${cleanPrompt}. Mara and Ren share a quick look, then commit to a new idea beside the story object. Strong silhouettes, expressive faces, purposeful environment detail.`,
          motionPrompt: `Mara realizes the new approach, signals to Ren, and they act together; the object visibly responds. Animate the acting beat with clean 2D timing and a brief camera push.`,
          transition: { type: 'zoom-through', durationFrames: 14 },
          canvas: { mode: 'story-cinema', background: '#080b14', textColor: '#ffffff', accentColor: '#fde047', backdropArtwork: 'abstract-waves' },
          decorations: { cameraMotion: 'slow-zoom-in' },
          elements: [],
        },
        {
          durationRatio: 1,
          layout: 'story-frame',
          mediaType: 'video',
          characters: ['Mara', 'Ren'],
          narrationCue: 'The final wide shot reveals what changed.',
          sceneDescription: 'A wide resolution shows the changed location and the two friends sharing the result.',
          shotType: 'wide closing shot',
          imagePrompt: `Original 2D animated closing frame for: ${cleanPrompt}. Wide view of Mara and Ren with the story object in its changed state; the environment shows the visible payoff. Warm evening light and a satisfying final composition.`,
          motionPrompt: `Mara and Ren share a relieved reaction as the camera drifts back to reveal the changed environment and the complete result.`,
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
  const shortTopic = words.slice(0, 5).join(' ') || 'Your Story';
  const script = quoteMatch ? quoteMatch[1] : cleanPrompt;
  const primaryArt = isTech ? 'neural-circuit' : isMusic ? 'vinyl-sound' : isGrowthOrBiz ? 'sprout-harvest' : 'compass-journey';
  const secondArt = isTech ? 'rocket-launch' : isMusic ? 'camera-lens' : isGrowthOrBiz ? 'city-horizon' : 'globe-earth';
  const accent = isTech ? '#2563eb' : isMusic ? '#7c3aed' : '#ef233c';

  return {
    templateStyle: 'motion-graphics',
    aspectRatio,
    title: shortTopic,
    visualStoryboard:
      `Dynamic Motion Graphics sequence tailored to "${shortTopic}": staggered word cascade with floating character bubble, horizontal wipe to studio white split visual, orbital badge reveal, and chevron-open finale.`,
    voiceoverScript: script,
    subtitles: script,
    suggestedVoice: isMusic ? 'Charon' : 'Puck',
    suggestedTone: isMusic ? 'storytelling and narrative' : 'energetic and excited',
    soundDesign,
    globalStyle: { primaryColor: accent, fontFamily: 'Inter, system-ui, sans-serif' },
    colorPalette: [accent, '#f59e0b', '#0f172a'],
    scenes: [
      {
        durationRatio: 1,
        layout: 'bubble-stage',
        sceneDescription: 'Bold vivid gradient canvas with word-by-word kinetic opening and floating character/icon bubbles.',
        canvas: { mode: 'vibrant', background: `linear-gradient(135deg, ${accent} 0%, #0f172a 140%)`, textColor: '#ffffff', accentColor: '#fde047' },
        decorations: { cameraMotion: 'push' },
        elements: [
          { type: 'word-cascade', content: shortTopic, staggerStyle: 'staircase' },
          {
            type: 'bubble-cluster',
            bubbles: [
              { artwork: 'character-hero', imagePrompt: `Expressive stylized 3D portrait character representing: ${shortTopic}`, size: 'lg', x: 77, y: 36, bgColor: '#ffffff' },
              { artwork: secondArt, size: 'md', x: 67, y: 66, bgColor: '#fde047' },
            ],
          },
        ],
      },
      {
        durationRatio: 1,
        layout: 'centered',
        sceneDescription: 'Horizontal color-block wipe revealing a crisp studio white split composition with editorial imagery.',
        transition: { type: 'curtain-wipe-left', color: accent, durationFrames: 14 },
        canvas: { mode: 'light', background: '#ffffff', textColor: '#0f172a', accentColor: accent, secondaryColor: '#f59e0b' },
        decorations: { cameraMotion: 'pan-right' },
        elements: [
          {
            type: 'split-showcase',
            align: 'media-right',
            kicker: 'Built with intention',
            content: shortTopic,
            subcontent: script.slice(0, 95) + (script.length > 95 ? '...' : ''),
            artwork: primaryArt,
            imagePrompt: `Crisp modern studio editorial visual representing ${shortTopic}`,
          },
        ],
      },
      {
        durationRatio: 1,
        layout: 'orbital-stage',
        sceneDescription: 'Circle iris reveal zooming into an animated orbital focus badge.',
        transition: { type: 'circle-iris', color: accent, durationFrames: 14 },
        canvas: { mode: 'editorial', background: '#f8fafc', textColor: '#0f172a', accentColor: accent },
        decorations: { cameraMotion: 'pull' },
        elements: [{ type: 'orbital-badge', content: shortTopic.toUpperCase().slice(0, 22), artwork: 'checkmark-seal' }],
      },
      {
        durationRatio: 1,
        layout: 'centered',
        sceneDescription: 'Chevron open transition into blurred atmospheric backdrop closing cleanly.',
        transition: { type: 'chevron-open', color: accent, durationFrames: 14 },
        canvas: { mode: 'blur-backdrop', background: '#0f172a', textColor: '#ffffff', accentColor: accent, backdropArtwork: secondArt },
        decorations: { cameraMotion: 'push' },
        elements: [{ type: 'kinetic-contrast', content: shortTopic.toUpperCase(), kicker: 'Crafted from your vision', kickerPosition: 'bottom', kickerColor: '#fde047' }],
      },
    ],
  };
}
