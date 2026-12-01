import { GoogleGenAI } from '@google/genai';
import { matchAudioTrack } from './audioLibrary.js';

const DIRECTOR_MODEL = 'gemini-3.8-flash';
const FALLBACK_MODEL = 'gemini-3.5-flash';

/**
 * Extract plain text robustly from Interactions API response across SDK revisions
 */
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

/**
 * AI Director:
 * Plans fast-paced, studio-grade motion-graphics videos inspired by Vox / Apple / editorial reels:
 * - Alternates crisp white, vivid saturated color-block, warm editorial, blurred scenic, and dark canvases.
 * - Uses physical wipe, chevron, circle iris, and slide-push transitions between overlapping scenes.
 * - Designs 4 to 7 bespoke rapid cuts using word cascades, split artwork showcases, orbital badges,
 *   high-contrast typographic cuts, and floating visual showcase cards.
 */
export async function directVideoPrompt({
  apiKey,
  prompt,
  durationSeconds = 15,
  isLongform = false,
  targetDurationMinutes = 5,
}) {
  const client = new GoogleGenAI({ apiKey });

  const systemInstruction = `You are an elite motion-graphics film director crafting fast-paced, broadcast-grade visual explainers and editorial stories (think Apple keynotes, Vox explainers, studio brand films).

STRICT RULES:
1. VOICEOVER SCRIPT:
   - Extract or write ONLY natural spoken narration.
   - NEVER include meta-instructions ("make a video", "narrator says", "show white background", "add upbeat music").
   - If the prompt includes exact quoted dialogue, polish and keep those spoken words cleanly.

2. BREAK OUT OF DARK SLIDE TEMPLATES:
   - NEVER generate generic "dark gradient box + quote card + bullet list" slide decks.
   - Generate 4 to 7 fast-moving visual cuts (scenes) that match the beat of the narration (~2 to 4 seconds per cut).
   - Contrast scenes boldly from cut to cut using ` + '`canvas.mode`' + `:
     * "light": Crisp pure studio white (#ffffff) with bold dark ink (#0f172a) and punchy color accent.
     * "vibrant": Bold saturated color block (e.g. "linear-gradient(135deg, #f43f5e 0%, #dc2626 100%)", cobalt "#2563eb", emerald "#059669", amber "#d97706") with white/dark ink contrast.
     * "editorial": Warm cream/sand ("#faf6f0") with charcoal typography (#1c1917).
     * "blur-backdrop": Rich Gaussian-blurred atmospheric artwork (` + '`backdropArtwork`' + `) behind floating centered text.
     * "dark": Deep obsidian (#090d16) — use sparingly, only where moody contrast makes sense!
   - Never use the same canvas mode or layout twice in a row!

3. REAL MOTION-GRAPHICS TRANSITIONS BETWEEN EVERY CUT:
   Set ` + '`transition.type`' + ` on scenes (scene 2 onward) choosing varied kinetic cuts:
   - "curtain-wipe-left" | "curtain-wipe-up" | "chevron-open" | "circle-iris" | "slide-push-left" | "slide-push-up" | "zoom-through" | "cross-dissolve"
   Include ` + '`transition.color`' + ` (bold hex accent matching the wipe ribbon) and ` + '`durationFrames`' + ` (12-16).

4. EXPRESSIVE ELEMENT TYPES (Choose diverse compositions tailored to the topic):
   - "word-cascade": { type: "word-cascade", content: "What if every street told a story?", highlightWord: "story?", staggerStyle: "staircase" | "inline" | "punch" }
   - "split-showcase": { type: "split-showcase", align: "media-left" | "media-right", kicker: "Smaller Lead", content: "Big Punchline", subcontent: "Supporting insight", artwork: "<artworkKey>" }
   - "kinetic-contrast": { type: "kinetic-contrast", kicker: "Smaller upper or lower contrast line", content: "GIANT HEADLINE", kickerPosition: "top" | "bottom" }
   - "orbital-badge": { type: "orbital-badge", content: "CURVED RING TITLE", artwork: "<artworkKey>" }
   - "floating-cards": { type: "floating-cards", cards: [{ title: "Card Title", caption: "Short detail", artwork: "<artworkKey>", accentColor: "#ef233c" }] } (3-4 cards!)
   - "bubble-cluster": { type: "bubble-cluster", bubbles: [{ artwork: "<artworkKey>", size: "lg" | "md" | "sm", x: 74, y: 36, bgColor: "#fde047" }] } (pair with "word-cascade" on layout "bubble-stage"!)
   - "hero-statement": { type: "hero-statement", content: "Single Word or Wide Punchline", styleVariant: "soft-fade-word" | "wide-cinematic" }
   - "metric-grid" / "story-bullets" / "quote-card": Use sparingly when stats, milestones, or quotes truly call for it.
   - "audio-visualizer": ONLY allowed if the prompt is specifically about music, DJing, beats, rap, or audio production! NEVER put audio visualizers in lifestyle, travel, food, business, history, or tech videos.

5. VALID ARTWORK KEYS (` + '`artwork`' + ` / ` + '`backdropArtwork`' + `):
   Pick the exact key matching each moment's subject:
   "eiffel-paris" | "cafe-espresso" | "globe-earth" | "city-horizon" | "sprout-harvest" | "neural-circuit" | "rocket-launch" | "vinyl-sound" | "mountain-peak" | "compass-journey" | "heart-community" | "checkmark-seal" | "abstract-waves" | "camera-lens"

6. RETURN ONLY VALID JSON matching this structure:
{
  "title": "<Punchy 3-6 word title>",
  "visualStoryboard": "<Fresh, plain-language summary of the actual scene sequence, transitions, and color shifts — never copy stock phrases>",
  "voiceoverScript": "<Pure spoken dialogue/narration only>",
  "subtitles": "<Same clean spoken narration text>",
  "suggestedVoice": "Charon" | "Puck" | "Kore" | "Aoede" | "Leda" | "Fenrir" | "Orus" | "Zephyr",
  "suggestedTone": "warm and conversational" | "storytelling and narrative" | "energetic and excited" | "calm and relaxed" | "dramatic and intense",
  "soundDesign": {
    "genre": "lofi" | "cinematic" | "inspiring" | "synthwave" | "trap",
    "moodDescription": "<Describe instrumentation & vibe fitting the prompt>",
    "tempoBpm": 95,
    "scale": "major" | "minor",
    "beatStyle": "lofi-groove" | "cinematic-pulse" | "piano-melody" | "synth-arpeggio" | "trap-pulse"
  },
  "globalStyle": { "primaryColor": "<Hex>", "fontFamily": "Inter, system-ui, sans-serif" },
  "colorPalette": ["<Hex 1>", "<Hex 2>", "<Hex 3>"],
  "scenes": [
    {
      "durationRatio": 1,
      "layout": "bubble-stage" | "split-showcase" | "centered" | "orbital-stage" | "card-wave" | "editorial-offset",
      "hideCaptions": false,
      "sceneDescription": "<Describe what happens in this cut: background theme, transition, artwork, typography motion>",
      "transition": { "type": "curtain-wipe-left", "color": "#dc2626", "durationFrames": 14 },
      "canvas": {
        "mode": "vibrant" | "light" | "editorial" | "blur-backdrop" | "dark",
        "background": "<CSS background>",
        "textColor": "<#ffffff or #0f172a>",
        "accentColor": "<Hex>",
        "secondaryColor": "<Hex>",
        "pattern": "none" | "subtle-dots" | "minimal-grid",
        "backdropArtwork": "<optional artworkKey when mode is blur-backdrop>"
      },
      "decorations": { "cameraMotion": "push" | "pull" | "pan-left" | "pan-right" | "drift" },
      "elements": [ ... ]
    }
  ]
}`;

  const promptInput = isLongform
    ? `User Long-Form YouTube Direction (~${targetDurationMinutes} minutes):\n"""${prompt}"""\nAuthor a multi-chapter documentary with expressive modern motion-graphics cuts, transitions, and chapter-matched artwork. Ensure chapters include rich 'elements', 'canvas', and 'transition' properties.`
    : `User Video Direction (~${durationSeconds} seconds):\n"""${prompt}"""\nDesign a truly unique, high-contrast motion-graphics film with 4 to 7 kinetic cuts, physical wipe/chevron transitions, and custom visual storytelling matching the prompt's exact world.`;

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
    if (parsed.voiceoverScript) {
      parsed.voiceoverScript = cleanScriptString(parsed.voiceoverScript);
    }
    if (!parsed.subtitles && parsed.voiceoverScript) {
      parsed.subtitles = parsed.voiceoverScript;
    }
    if (!parsed.soundDesign) {
      parsed.soundDesign = inferSoundDesignFromPrompt(prompt);
    }

    parsed.soundDesign.matchedTrack = matchAudioTrack(prompt, parsed.soundDesign);
    return parsed;
  } catch (err) {
    console.warn('AI Director API call or parse failed, using dynamic fallback plan:', err.message);
    return createFallbackDirectorPlan(prompt, durationSeconds);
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

function inferSoundDesignFromPrompt(prompt) {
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

/**
 * Dynamic Fallback Plan using the new Motion Graphics Studio Engine (Vibrant + Crisp White + Transitions)
 */
function createFallbackDirectorPlan(prompt, durationSeconds) {
  const cleanPrompt = cleanScriptString(prompt);
  const quoteMatch = prompt.match(/["“']([^"”']{15,})["”']/);
  const soundDesign = inferSoundDesignFromPrompt(prompt);
  const matchedTrack = matchAudioTrack(prompt, soundDesign);
  soundDesign.matchedTrack = matchedTrack;

  const isParis = /paris|france|seine|cafe|espresso|bistro/i.test(prompt);
  const isTech = /tech|ai|code|software|cyber|future/i.test(prompt);
  const isMusic = /nasty\s*c|rap|hiphop|durban|beat|808|drill/i.test(prompt);
  const isGrowthOrBiz = /business|job|farm|develop|growth|impact|climate|health|school/i.test(prompt);

  if (isParis) {
    const script = quoteMatch
      ? quoteMatch[1]
      : 'Paris is never just a destination. It is a morning espresso on a quiet corner, warm sunlight across old stone, and the art of turning every ordinary walk into something unforgettable.';

    return {
      title: 'Living in Paris',
      visualStoryboard:
        'A bright editorial motion film opening on warm crimson-terracotta word cascades with floating Parisian medallions, snapping to crisp studio white split artwork of the Eiffel Tower & espresso cup, cutting via chevron iris into a sunset showcase of Paris moments.',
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
          sceneDescription: 'Vibrant coral-crimson background with words popping in staircase rhythm beside floating Parisian icon bubbles.',
          canvas: {
            mode: 'vibrant',
            background: 'linear-gradient(135deg, #f43f5e 0%, #be123c 100%)',
            textColor: '#ffffff',
            accentColor: '#fde047',
          },
          decorations: { cameraMotion: 'push' },
          elements: [
            { type: 'word-cascade', content: 'What if every morning felt like art?', highlightWord: 'art?', staggerStyle: 'staircase' },
            {
              type: 'bubble-cluster',
              bubbles: [
                { artwork: 'eiffel-paris', size: 'lg', x: 78, y: 34, bgColor: '#fef3c7' },
                { artwork: 'cafe-espresso', size: 'md', x: 68, y: 66, bgColor: '#ffffff' },
                { artwork: 'compass-journey', size: 'sm', x: 86, y: 68, bgColor: '#fde047' },
              ],
            },
          ],
        },
        {
          durationRatio: 1,
          layout: 'centered',
          sceneDescription: 'Curtain wipe into crisp studio white split canvas pairing bold dark ink typography with an animated Parisian espresso illustration.',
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
            },
          ],
        },
        {
          durationRatio: 1,
          layout: 'card-wave',
          sceneDescription: 'Vibrant terracotta-gold color block wipe revealing three floating framed Paris moment cards waving upward.',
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
          sceneDescription: 'Chevron open transition into blurred globe/sunset backdrop framing a clean, wide poetic closing statement.',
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

  // Generic dynamic multi-cut editorial storyboard tailored to ANY prompt
  const words = cleanPrompt.split(/\s+/).filter(Boolean);
  const shortTopic = words.slice(0, 5).join(' ') || 'Your Story';
  const script = quoteMatch ? quoteMatch[1] : cleanPrompt;
  const primaryArt = isTech ? 'neural-circuit' : isMusic ? 'vinyl-sound' : isGrowthOrBiz ? 'sprout-harvest' : 'compass-journey';
  const secondArt = isTech ? 'rocket-launch' : isMusic ? 'camera-lens' : isGrowthOrBiz ? 'city-horizon' : 'globe-earth';
  const accent = isTech ? '#2563eb' : isMusic ? '#7c3aed' : '#ef233c';

  return {
    title: shortTopic,
    visualStoryboard:
      `Dynamic high-contrast visual cuts tailored to "${shortTopic}": staggered opening word cascade on vibrant color canvas, curtain wipe to crisp studio white split artwork, orbital spotlight focus, and chevron-reveal closing statement.`,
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
        sceneDescription: 'Bold vivid gradient canvas with word-by-word kinetic opening and floating icon bubbles.',
        canvas: {
          mode: 'vibrant',
          background: `linear-gradient(135deg, ${accent} 0%, #0f172a 140%)`,
          textColor: '#ffffff',
          accentColor: '#fde047',
        },
        decorations: { cameraMotion: 'push' },
        elements: [
          { type: 'word-cascade', content: shortTopic, staggerStyle: 'staircase' },
          {
            type: 'bubble-cluster',
            bubbles: [
              { artwork: primaryArt, size: 'lg', x: 77, y: 36, bgColor: '#ffffff' },
              { artwork: secondArt, size: 'md', x: 67, y: 66, bgColor: '#fde047' },
            ],
          },
        ],
      },
      {
        durationRatio: 1,
        layout: 'centered',
        sceneDescription: 'Horizontal color-block wipe revealing a crisp studio white split composition with animated vector illustration.',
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
          },
        ],
      },
      {
        durationRatio: 1,
        layout: 'orbital-stage',
        sceneDescription: 'Circle iris reveal zooming into an animated orbital focus badge with curved text.',
        transition: { type: 'circle-iris', color: accent, durationFrames: 14 },
        canvas: { mode: 'editorial', background: '#f8fafc', textColor: '#0f172a', accentColor: accent },
        decorations: { cameraMotion: 'pull' },
        elements: [
          { type: 'orbital-badge', content: shortTopic.toUpperCase().slice(0, 22), artwork: 'checkmark-seal' },
        ],
      },
      {
        durationRatio: 1,
        layout: 'centered',
        sceneDescription: 'Chevron open transition into blurred atmospheric backdrop closing with bold typographic contrast.',
        transition: { type: 'chevron-open', color: accent, durationFrames: 14 },
        canvas: { mode: 'blur-backdrop', background: '#0f172a', textColor: '#ffffff', accentColor: accent, backdropArtwork: secondArt },
        decorations: { cameraMotion: 'push' },
        elements: [
          { type: 'kinetic-contrast', content: shortTopic.toUpperCase(), kicker: 'Crafted from your vision', kickerPosition: 'bottom', kickerColor: '#fde047' },
        ],
      },
    ],
  };
}
