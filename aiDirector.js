import { GoogleGenAI } from '@google/genai';
import { matchAudioTrack } from './audioLibrary.js';

const DIRECTOR_MODEL = 'gemini-3.5-flash';

/**
 * AI Director:
 * 1. Understands user vision & intent without constraints.
 * 2. Isolates spoken dialogue (NEVER speaks instructions).
 * 3. Authors high-end cinematic visual storyboard & scene-by-scene cinematography descriptions.
 * 4. Auto-matches and selects authentic background music from curated audio library.
 */
export async function directVideoPrompt({
  apiKey,
  prompt,
  durationSeconds = 15,
  isLongform = false,
  targetDurationMinutes = 5,
}) {
  const client = new GoogleGenAI({ apiKey });

  const systemInstruction = `You are a visionary Hollywood creative director, executive documentary producer, elite motion designer, and sound supervisor.
You create breathtaking, broadcast-quality motion graphics and music video documentaries.

YOUR MANDATE:
Read and deeply understand the user's freeform prompt. Break it down into:
1. PURE VOICEOVER SCRIPT:
   - NEVER speak instructions, camera notes, or metadata aloud (e.g. NEVER speak "Make a video", "talking about", "have the narrator say", "use neon blue", "include background beat").
   - If user gave specific quotes or dialogue, extract and polish ONLY those exact spoken words.
   - If user gave a topic or concept, write a punchy, broadcast-ready spoken script in natural human conversational English.

2. DETAILED SCENE-BY-SCENE CINEMATOGRAPHY & VISUAL DESCRIPTIONS:
   - For the whole video, author a vivid "visualStoryboard" explaining the cinematic arc, camera direction, lighting, and mood.
   - Design 2 to 4 visually DISTINCT, dynamic scenes.
   - DO NOT follow dry, generic templates or dummy placeholders!
   - For EVERY SINGLE SCENE, you MUST provide a detailed "sceneDescription":
     * Explain precisely what is visually happening on screen: camera movement (e.g. "Slow cinematic push-in towards center", "Lateral drift across neon city bokeh"), background atmosphere, volumetric lighting, particle effects, and how graphics enter and interact.
     * Describe the exact visual metaphor or focal graphics.
   - Utilize advanced motion elements:
     * "kinetic-title": Giant bold kinetic typography with split gradient fills, glowing underline, and secondary descriptive subtitle.
     * "audio-visualizer": 32-bar pulsing neon equalizer frequency bars reacting to the beat.
     * "quote-card": Frosted glassmorphism card with glowing quotation icon ("), author tag, and crisp italic text.
     * "metric-grid": Split KPI cards with glowing numbers (e.g. "100M+ Streams", "DEF JAM SIGNING", "#1 BILLBOARD").
     * "story-bullets": Staggered key takeaway cards with neon diamond markers.
     * "badge": Sleek uppercase neon pill badge.

3. SOUND DESIGN & BACKGROUND MUSIC SELECTION:
   - Determine the exact musical genre: "trap" | "cinematic" | "lofi" | "synthwave" | "inspiring".
   - (For rap, hip hop, Nasty C, Durban, hype, drill -> always choose "trap").
   - (For documentary, deep story, film, drama -> choose "cinematic").
   - (For chill, midnight, relaxed -> choose "lofi").
   - (For tech, code, AI, future -> choose "synthwave").
   - (For motivational, triumph, uplift -> choose "inspiring").
   - Specify tempo BPM, scale, and descriptive mood.

4. RETURN ONLY VALID JSON. No markdown code blocks, no preamble.

JSON SCHEMA:
{
  "title": "Short Punchy Title (e.g. Nasty C: Durban to Global Fame)",
  "visualStoryboard": "Cinematic Director Breakdown: Scene 1 opens with camera pushing into a neon kinetic title with 32-bar trap 808 audio visualizers pulsing in cyan and gold. Scene 2 transitions into a floating frosted glassmorphism quote card with Nasty C's words. Scene 3 unveils a high-energy metric grid celebrating his global streaming milestones.",
  "voiceoverScript": "The exact polished words that will be spoken aloud by the voice actor. No instructions or labels.",
  "subtitles": "Short on-screen caption string for viewers",
  "suggestedVoice": "Charon" (for deep/serious/doc) | "Puck" (energetic/youthful) | "Kore" (warm female) | "Fenrir" (dramatic/bold) | "Aoede" (smooth) | "Leda" (calm),
  "suggestedTone": "storytelling and narrative" | "dramatic and intense" | "energetic and excited" | "warm and conversational",
  "soundDesign": {
    "genre": "trap" | "cinematic" | "lofi" | "synthwave" | "inspiring",
    "moodDescription": "Punchy Durban 808 trap beat with dark synth pads and hi-hat rolls",
    "tempoBpm": 88,
    "scale": "minor",
    "beatStyle": "trap-pulse",
    "waveform": "mixed"
  },
  "globalStyle": {
    "primaryColor": "#38bdf8",
    "fontFamily": "Inter, system-ui, sans-serif"
  },
  "colorPalette": ["#38bdf8", "#fbbf24", "#a855f7", "#ec4899"],
  "scenes": [
    {
      "durationRatio": 1,
      "layout": "kinetic-hero",
      "sceneDescription": "Moody Durban coastal nightscape with deep midnight-indigo atmosphere and warm sodium-vapor glow. The camera executes a slow cinematic push-in towards a bold split-gradient kinetic headline 'DURBAN TO DEF JAM'. Beneath the title, a 32-bar neon cyan audio equalizer visualizer pulses dynamically with the 808 sub-bass.",
      "background": {
        "css": "radial-gradient(circle at 60% 30%, rgba(56,189,248,0.28) 0%, transparent 60%), radial-gradient(circle at 20% 80%, rgba(251,191,36,0.18) 0%, transparent 50%), #07080d",
        "particleType": "circles"
      },
      "decorations": {
        "glowColor": "#38bdf8",
        "gridOpacity": 0.55,
        "showVisualizer": true,
        "cameraMotion": "push"
      },
      "elements": [
        {
          "type": "badge",
          "content": "ORIGIN STORY",
          "style": { "fontSize": 18, "fontWeight": 800, "color": "#38bdf8", "border": "1.5px solid #38bdf8", "padding": "6px 22px", "borderRadius": 999, "backgroundColor": "rgba(56,189,248,0.1)" },
          "animation": { "type": "pop", "delayFrames": 0 }
        },
        {
          "type": "kinetic-title",
          "content": "DURBAN TO DEF JAM",
          "subcontent": "From South African cyphers to world stages.",
          "accentColor": "#38bdf8",
          "animation": { "type": "slide-up", "delayFrames": 3 }
        },
        {
          "type": "audio-visualizer",
          "accentColor": "#38bdf8",
          "animation": { "type": "fade", "delayFrames": 6 }
        }
      ]
    },
    {
      "durationRatio": 1,
      "layout": "quote-card",
      "sceneDescription": "Atmospheric lateral camera drift revealing a floating frosted glassmorphism quote card. Warm amber particles float like dust motes through volumetric light beams. A glowing quotation badge illuminates personal reflections, rendered in crisp high-contrast italic typography.",
      "background": {
        "css": "radial-gradient(circle at 40% 50%, rgba(251,191,36,0.22) 0%, transparent 60%), #07080d",
        "particleType": "circles"
      },
      "decorations": {
        "glowColor": "#fbbf24",
        "gridOpacity": 0.5,
        "cameraMotion": "drift"
      },
      "elements": [
        {
          "type": "quote-card",
          "content": "I always knew the music was bigger than the city. Lyricism was the only ticket.",
          "quoteAuthor": "NASTY C // DURBAN, SOUTH AFRICA",
          "accentColor": "#fbbf24",
          "animation": { "type": "pop", "delayFrames": 2 }
        }
      ]
    },
    {
      "durationRatio": 1,
      "layout": "metric-grid",
      "sceneDescription": "Expansive camera push-in into a 3-column split metric grid illuminated with electric ultraviolet and cyan neon halos. Key career milestones count up dynamically, framed by architectural perspective grid lines.",
      "background": {
        "css": "radial-gradient(circle at 70% 40%, rgba(168,85,247,0.25) 0%, transparent 60%), #07080d",
        "particleType": "circles"
      },
      "decorations": {
        "glowColor": "#a855f7",
        "gridOpacity": 0.55,
        "cameraMotion": "push"
      },
      "elements": [
        {
          "type": "badge",
          "content": "GLOBAL IMPACT",
          "style": { "fontSize": 18, "fontWeight": 800, "color": "#a855f7", "border": "1.5px solid #a855f7", "padding": "6px 22px", "borderRadius": 999, "backgroundColor": "rgba(168,85,247,0.1)" },
          "animation": { "type": "pop", "delayFrames": 0 }
        },
        {
          "type": "metric-grid",
          "metrics": [
            { "value": "100M+", "label": "Global Streams" },
            { "value": "DEF JAM", "label": "World Signing" },
            { "value": "#1", "label": "Billboard Chart" }
          ],
          "accentColor": "#a855f7",
          "animation": { "type": "slide-up", "delayFrames": 4 }
        }
      ]
    }
  ]
}`;

  const promptInput = isLongform
    ? `User Long-Form YouTube Direction (~${targetDurationMinutes} minutes):\n"""${prompt}"""\nAnalyze the prompt to create a multi-chapter documentary script, background audio sound design, and detailed visual scenes with vivid scene descriptions.`
    : `User Video Direction (~${durationSeconds} seconds):\n"""${prompt}"""\nAnalyze the prompt to extract the voiceover speech script, compose background audio sound design, and design unique visual scenes with sceneDescriptions.`;

  try {
    const interaction = await client.interactions.create({
      model: DIRECTOR_MODEL,
      system_instruction: systemInstruction,
      input: promptInput,
      store: false,
    });

    const rawText = interaction.output_text || '';
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();

    const parsed = JSON.parse(cleaned);
    if (parsed.voiceoverScript) {
      parsed.voiceoverScript = cleanScriptString(parsed.voiceoverScript);
    }
    if (!parsed.soundDesign) {
      parsed.soundDesign = {
        genre: 'trap',
        moodDescription: 'Atmospheric cinematic 808 pulse',
        tempoBpm: 88,
        scale: 'minor',
        beatStyle: 'trap-pulse',
      };
    }

    parsed.soundDesign.matchedTrack = matchAudioTrack(prompt, parsed.soundDesign);
    return parsed;
  } catch (err) {
    console.warn('AI Director API call or parse failed, using bespoke fallback plan:', err.message);
    return createFallbackDirectorPlan(prompt, durationSeconds);
  }
}

/**
 * Removes any accidental prompt instruction artifacts
 */
function cleanScriptString(str) {
  if (!str) return '';
  return str
    .replace(/^(Narrator|Voiceover|Voice|Speaker|Audio):\s*/i, '')
    .replace(/^["']|["']$/g, '')
    .replace(/^(Make a video|Create a video|This video is about|A video about)\s+/i, '')
    .trim();
}

/**
 * High-end Fallback Plan if API response is invalid or offline
 */
function createFallbackDirectorPlan(prompt, durationSeconds) {
  const cleanPrompt = cleanScriptString(prompt);
  const matchedTrack = matchAudioTrack(prompt, { genre: 'trap' });

  // Extract quotes if user provided them in prompt
  const quoteMatch = prompt.match(/["“']([^"”']{15,})["”']/);
  const extractedQuote = quoteMatch
    ? quoteMatch[1]
    : 'I always knew the music was bigger than the city. Lyricism was the only ticket.';

  const isNastyC = /nasty\s*c|durban/i.test(prompt);
  const title = isNastyC
    ? 'Nasty C: Durban to Global Fame'
    : prompt.length > 30
    ? prompt.slice(0, 30) + '...'
    : prompt;

  return {
    title,
    visualStoryboard:
      'Cinematic Director Storyboard: Scene 1 pushes camera into a high-impact kinetic title with 32-bar audio visualizer frequency bars dancing in cyan and gold. Scene 2 transitions into a floating frosted glassmorphism quote card displaying personal words and reflections. Scene 3 unveils a glowing metric grid showcasing milestone metrics.',
    voiceoverScript: extractedQuote,
    subtitles: extractedQuote,
    suggestedVoice: 'Charon',
    suggestedTone: 'storytelling and narrative',
    soundDesign: {
      genre: matchedTrack.genre,
      moodDescription: matchedTrack.description,
      tempoBpm: matchedTrack.bpm,
      scale: matchedTrack.scale,
      beatStyle: matchedTrack.genre === 'trap' ? 'trap-pulse' : 'cinematic-thud',
      matchedTrack,
    },
    globalStyle: { primaryColor: '#38bdf8' },
    colorPalette: ['#38bdf8', '#fbbf24', '#a855f7'],
    scenes: [
      {
        durationRatio: 1,
        layout: 'kinetic-hero',
        sceneDescription:
          'Moody coastal nightscape with deep midnight-indigo atmosphere and warm sodium-vapor glow. The camera executes a slow cinematic push-in towards a bold split-gradient kinetic headline. Beneath the title, a 32-bar neon cyan audio equalizer visualizer pulses dynamically with the 808 sub-bass, reflecting like light on wet asphalt.',
        background: {
          css: 'radial-gradient(circle at 60% 40%, rgba(56,189,248,0.28) 0%, transparent 60%), #07080d',
          particleType: 'circles',
        },
        decorations: { glowColor: '#38bdf8', gridOpacity: 0.55, showVisualizer: true, cameraMotion: 'push' },
        elements: [
          {
            type: 'badge',
            content: 'SPOTLIGHT',
            style: { fontSize: 18, fontWeight: 800, color: '#38bdf8', border: '1.5px solid #38bdf8', padding: '6px 20px', borderRadius: 999, backgroundColor: 'rgba(56,189,248,0.1)' },
            animation: { type: 'pop', delayFrames: 0 },
          },
          {
            type: 'kinetic-title',
            content: isNastyC ? 'DURBAN TO DEF JAM' : title.toUpperCase(),
            subcontent: isNastyC ? 'From South African cyphers to world stages.' : 'Crafted with bespoke cinematic motion design.',
            accentColor: '#38bdf8',
            animation: { type: 'slide-up', delayFrames: 3 },
          },
          {
            type: 'audio-visualizer',
            accentColor: '#38bdf8',
            animation: { type: 'fade', delayFrames: 6 },
          },
        ],
      },
      {
        durationRatio: 1,
        layout: 'quote-card',
        sceneDescription:
          'Atmospheric lateral camera drift revealing a floating frosted glassmorphism quote card. Warm amber particles float like dust motes through volumetric light beams. A glowing quotation badge illuminates personal reflections, rendered in crisp high-contrast italic typography.',
        background: {
          css: 'radial-gradient(circle at 40% 50%, rgba(251,191,36,0.22) 0%, transparent 60%), #07080d',
          particleType: 'circles',
        },
        decorations: { glowColor: '#fbbf24', gridOpacity: 0.5, cameraMotion: 'drift' },
        elements: [
          {
            type: 'quote-card',
            content: extractedQuote,
            quoteAuthor: isNastyC ? 'NASTY C // DURBAN, SOUTH AFRICA' : 'DIRECTOR STATEMENT',
            accentColor: '#fbbf24',
            animation: { type: 'pop', delayFrames: 2 },
          },
        ],
      },
      {
        durationRatio: 1,
        layout: 'metric-grid',
        sceneDescription:
          'Expansive camera push-in into a 3-column split metric grid illuminated with electric ultraviolet and cyan neon halos. Key career milestones count up dynamically, framed by architectural perspective grid lines.',
        background: {
          css: 'radial-gradient(circle at 70% 40%, rgba(168,85,247,0.25) 0%, transparent 60%), #07080d',
          particleType: 'circles',
        },
        decorations: { glowColor: '#a855f7', gridOpacity: 0.55, cameraMotion: 'push' },
        elements: [
          {
            type: 'badge',
            content: 'GLOBAL IMPACT',
            style: { fontSize: 18, fontWeight: 800, color: '#a855f7', border: '1.5px solid #a855f7', padding: '6px 22px', borderRadius: 999, backgroundColor: 'rgba(168,85,247,0.1)' },
            animation: { type: 'pop', delayFrames: 0 },
          },
          {
            type: 'metric-grid',
            metrics: [
              { value: '100M+', label: 'Global Streams' },
              { value: 'DEF JAM', label: 'World Signing' },
              { value: '#1', label: 'Billboard Chart' },
            ],
            accentColor: '#a855f7',
            animation: { type: 'slide-up', delayFrames: 4 },
          },
        ],
      },
    ],
  };
}
