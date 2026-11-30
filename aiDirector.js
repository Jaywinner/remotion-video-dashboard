import { GoogleGenAI } from '@google/genai';

const DIRECTOR_MODEL = 'gemini-3.5-flash';

/**
 * AI Director: Reads any natural language prompt, analyzes user intent,
 * extracts ONLY the actual spoken words (never speaking prompt instructions aloud),
 * designs dynamic visual scenes with characters, transitions, and complex layouts,
 * AND generates custom background audio specifications - all unique per prompt.
 */
export async function directVideoPrompt({
  apiKey,
  prompt,
  durationSeconds = 15,
  isLongform = false,
  targetDurationMinutes = 5,
}) {
  const client = new GoogleGenAI({ apiKey });

  const systemInstruction = `You are an elite Hollywood creative director, executive documentary producer, motion designer, and sound composer - known for creating visually stunning, unique music videos and documentary-style content with dynamic animations, characters, and transitions.

Your job is to read and understand the user's freeform prompt. The user will give you instructions, ideas, directions, background sound ideas, and maybe spoken text in natural, casual, or complex language.

CRITICAL RULES FOR VOICEOVER EXTRACTION:
1. NEVER include instructions, metadata, or camera directions in "voiceoverScript" (e.g. NEVER include words like "make a video", "talking about", "3D character", "use neon blue", "have the narrator say", "the scene opens with", "include background audio").
2. If the user provided specific words or quotes they want spoken, extract and polish ONLY those spoken words.
3. If the user gave a topic or idea without exact dialogue, write a compelling, broadcast-ready script in spoken conversational English matching their tone.
4. "voiceoverScript" must read 100% like a real human voice actor speaking to an audience.
5. "subtitles" should be a clean, readable version of the narration for on-screen captions (max 20-30 words per scene).
6. "soundDesign" MUST be designed to match the mood of the video AND be unique to each prompt:
   - "moodDescription": Short summary of the background audio (e.g. "Dark 90 BPM trap sub-bass with moody cinematic pads")
   - "tempoBpm": number (60 to 160) - MUST vary between prompts
   - "scale": "minor" | "major" | "pentatonic" | "dorian" | "dissonant" - MUST vary between prompts
   - "beatStyle": "four-on-floor" | "trap-pulse" | "cinematic-thud" | "breakbeat" | "ambient-drift" - MUST vary between prompts
   - "waveform": "sine" | "triangle" | "sawtooth" | "mixed" - MUST vary between prompts
   - "basePitchHz": number (200-400) - unique base frequency per prompt
7. "scenes" must contain 2 to 4 visually DISTINCT motion graphics scenes with unique characters, titles, badges, metrics, cards, AND dynamic transitions between them. Each scene must look completely different from the others.
8. "transitionEffects" must describe how one scene transitions to the next (e.g., "cross-fade with upward slide", "push left with rotation", "dissolve with particle burst").
9. "characterDescriptions" must include unique character concepts for each scene if applicable.
10. "colorPalettes" must be unique hex color schemes for each prompt.
11. "animationStyles" must define unique animation styles per scene (not just fade/slide/pop - get creative!).
12. Return ONLY valid JSON (no markdown fences, no explanatory text).

JSON SCHEMA:
{
  "title": "Short Punchy Title (e.g. Nasty C: Durban to Global Fame)",
  "voiceoverScript": "The exact polished words that will be spoken aloud by the voice actor. No instructions or labels.",
  "subtitles": "Short on-screen caption string for viewers",
  "suggestedVoice": "Charon" (for deep/serious/doc) | "Puck" (energetic/youthful) | "Kore" (warm female) | "Fenrir" (dramatic/bold) | "Aoede" (smooth) | "Leda" (calm),
  "suggestedTone": "storytelling and narrative" | "dramatic and intense" | "energetic and excited" | "warm and conversational",
  "soundDesign": {
    "moodDescription": "Atmospheric cinematic score with low-end pulse",
    "tempoBpm": 110,
    "scale": "minor",
    "beatStyle": "cinematic-thud",
    "waveform": "mixed",
    "basePitchHz": 330
  },
  "globalStyle": {
    "primaryColor": "#hexColor",
    "fontFamily": "Inter, system-ui, sans-serif"
  },
  "colorPalette": ["#FF6B6B", "#4ECDC4", "#45B7D1"],
  "characterDescriptions": [
    {
      "sceneIndex": 0,
      "characterType": "abstract-shape" | "tech-icon" | "character-portrait" | "gradient-shape" | "none",
      "description": "Unique description of visual element for this scene",
      "style": "minimalist | detailed | retro | futuristic | abstract"
    }
  ],
  "animationStyles": [
    {
      "sceneIndex": 0,
      "enterAnimation": "fade | slide-up | slide-left | scale | pop | spin | flip | shuffle | wave | bounce | none",
      "exitAnimation": "fade | slide-up | slide-left | scale | pop | spin | flip | shuffle | wave | bounce | none",
      "transitionEffect": "cross-fade | push-left | push-right | dissolve | slide-up | slide-left | rotate | spin | particle-burst | none",
      "durationRatio": 1
    }
  ],
  "scenes": [
    {
      "durationRatio": 1,
      "chapterLabel": "Chapter or Scene Label",
      "background": {
        "css": "CSS radial or linear gradient matching the mood - MUST be unique per scene",
        "useParticles": true | false,
        "particleType": "circles | squares | lines | organic | none"
      },
      "elements": [
        {
          "type": "badge" | "text" | "card" | "shape" | "code" | "metric" | "image-placeholder" | "3d-box",
          "content": "UPPERCASE BADGE or headline text",
          "style": { 
            "fontSize": 20, 
            "fontWeight": 800, 
            "color": "#38bdf8", 
            "border": "1.5px solid #38bdf8", 
            "padding": "6px 20px", 
            "borderRadius": 999, 
            "marginBottom": 20,
            "backgroundColor": "rgba(56,189,248,0.08)",
            "textTransform": "uppercase"
          },
          "animation": { 
            "type": "fade | slide-up | slide-left | scale | pop | spin | flip | shuffle | wave | bounce | none",
            "delayFrames": number,
            "damping": number,
            "stiffness": number 
          }
        }
      ],
      "characterConcept": {
        "type": "abstract-shape | tech-icon | character-portrait | gradient-shape | none",
        "description": "Unique visual concept for this scene's character or focal element",
        "style": "minimalist | detailed | retro | futuristic | abstract",
        "color": "#hexColor"
      },
      "overlayEffects": [
        "glow | neon | gradient | particle-trail | shadow | none"
      ]
    }
  ],
  "transitionEffects": [
    {
      "fromScene": 0,
      "toScene": 1,
      "effect": "cross-fade | push-left | push-right | dissolve | slide-up | slide-left | rotate | spin | particle-burst | typewriter | none",
      "durationFrames": number,
      "easing": "ease-in | ease-out | ease-in-out | linear"
    }
  ]
}`;

  const promptInput = isLongform
    ? `User Long-Form YouTube Direction (~${targetDurationMinutes} minutes):\n"""${prompt}"""\nAnalyze the prompt to create a multi-chapter documentary script, background audio sound design, and visual plan.`
    : `User Video Direction (~${durationSeconds} seconds):\n"""${prompt}"""\nAnalyze the prompt to extract the voiceover speech script, compose background audio sound design, and design the visual scenes.`;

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

  try {
    const parsed = JSON.parse(cleaned);
    if (parsed.voiceoverScript) {
      parsed.voiceoverScript = cleanScriptString(parsed.voiceoverScript);
    }
    if (!parsed.soundDesign) {
      parsed.soundDesign = {
        moodDescription: 'Atmospheric cinematic pulse',
        tempoBpm: 110,
        scale: 'minor',
        beatStyle: 'cinematic-thud',
        waveform: 'mixed',
      };
    }
    return parsed;
  } catch (err) {
    console.warn('AI Director parse failed, creating fallback plan:', err.message);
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
 * Safe fallback plan if API response is invalid
 */
function createFallbackDirectorPlan(prompt, durationSeconds) {
  const cleanPrompt = cleanScriptString(prompt);
  return {
    title: cleanPrompt.slice(0, 40) || 'Video Production',
    voiceoverScript: cleanPrompt || 'Welcome to this production.',
    subtitles: cleanPrompt.slice(0, 100) || 'Welcome to this production.',
    suggestedVoice: 'Charon',
    suggestedTone: 'storytelling and narrative',
    soundDesign: {
      moodDescription: 'Atmospheric cinematic soundtrack',
      tempoBpm: 110,
      scale: 'minor',
      beatStyle: 'cinematic-thud',
      waveform: 'mixed',
      basePitchHz: 220,
    },
    globalStyle: { primaryColor: '#38bdf8' },
    colorPalette: ['#38bdf8', '#a855f7', '#f43f5e', '#10b981', '#f59e0b'],
    characterDescriptions: [
      { sceneIndex: 0, characterType: 'abstract-shape', description: 'Dynamic abstract shapes', style: 'detailed', color: '#4ECDC4' },
    ],
    animationStyles: [
      { sceneIndex: 0, enterAnimation: 'fade', exitAnimation: 'fade', transitionEffect: 'cross-fade', durationRatio: 1 },
    ],
    transitionEffects: [
      { fromScene: 0, toScene: 1, effect: 'cross-fade', durationFrames: 8, easing: 'ease-in-out' },
    ],
    scenes: [
      {
        durationRatio: 1,
        background: {
          css: 'radial-gradient(circle at 60% 40%, rgba(56,189,248,0.25) 0%, transparent 60%), #07080d',
          particleType: 'circles',
          colors: ['#38bdf8', '#a855f7'],
        },
        decorations: { glowColor: '#38bdf8', gridOpacity: 0.5 },
        characterConcept: {
          type: 'abstract-shape',
          description: 'Dynamic abstract shapes that pulse with the music',
          style: 'detailed',
          color: '#4ECDC4',
        },
        overlayEffects: ['glow', 'neon'],
        elements: [
          {
            type: 'badge',
            content: 'SPOTLIGHT',
            style: { fontSize: 22, fontWeight: 800, color: '#38bdf8', border: '1.5px solid #38bdf8', padding: '6px 20px', borderRadius: 999, marginBottom: 20 },
          },
          {
            type: 'text',
            content: cleanPrompt.slice(0, 70),
            style: { fontSize: 72, fontWeight: 900, color: '#ffffff', maxWidth: 1300 },
          },
        ],
      },
    ],
  };
}
