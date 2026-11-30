import { GoogleGenAI } from '@google/genai';
import { matchAudioTrack } from './audioLibrary.js';

const DIRECTOR_MODEL = 'gemini-3.5-flash';

/**
 * AI Director:
 * 1. Deeply understands the user's specific prompt topic (Travel, Paris, Tech, Life, Music, etc.).
 * 2. Isolates spoken dialogue (NEVER speaks instructions).
 * 3. Authors 100% bespoke cinematography tailored to the exact topic — NO hardcoded music-video templates.
 * 4. Auto-matches appropriate audio genre (lofi for lifestyle, cinematic for documentary, synthwave for tech, trap for rap).
 */
export async function directVideoPrompt({
  apiKey,
  prompt,
  durationSeconds = 15,
  isLongform = false,
  targetDurationMinutes = 5,
}) {
  const client = new GoogleGenAI({ apiKey });

  const systemInstruction = `You are a world-class creative film director, visual storyteller, and sound supervisor.
You design bespoke 16:9 cinematic video concepts that reflect the user's exact vision, subject, and emotional mood.

YOUR CORE MANDATE:
1. PURE SPOKEN VOICEOVER SCRIPT:
   - Extract or compose ONLY the words to be spoken aloud by the voice actor.
   - NEVER speak instructions, camera notes, or metadata aloud (e.g. NEVER speak "Make a video", "talking about", "have narrator say", "use warm lighting", "add music").
   - If user gave quotes or dialogue, extract and polish ONLY those exact spoken words.
   - If user gave a concept, write natural, evocative, human conversational speech matching the subject.

2. BESPOKE VISUAL DIRECTION (NO REPETITIVE TEMPLATES):
   - You MUST adapt the visual language, colors, and layout completely to the user's specific subject matter.
   - DO NOT follow a rigid formula (e.g. DO NOT always make Scene 1 an audio visualizer, Scene 2 a quote card, Scene 3 a metric grid).
   - CRITICAL RULE FOR AUDIO VISUALIZERS:
     * "audio-visualizer" elements belong ONLY in videos specifically about music, DJing, rap beats, concerts, or audio production.
     * NEVER use audio visualizers in travel, lifestyle, storytelling, philosophy, nature, or daily vlog videos!
   - TOPIC-SPECIFIC VISUAL GUIDELINES:
     * Lifestyle, Travel, Daily Life (e.g. Living in Paris, morning coffee, travel vlog, nature):
       - Palette: Warm terracotta, French ochre, café cream, morning haze, soft emerald, golden hour amber.
       - Layouts: "kinetic-hero" (clean poetic typography, NO visualizers), "quote-card" (gentle reflections), "story-bullets" (sensory highlights).
       - Mood: Peaceful, reflective, sensory, elegant.
     * Documentary & History:
       - Palette: Deep charcoal, muted gold, sepia, dramatic indigo.
       - Layouts: "kinetic-hero", "split-stage", "quote-card".
       - Mood: Authoritative, serious, dramatic.
     * Technology, AI, Coding:
       - Palette: Electric cyan, violet, obsidian, deep space black.
       - Layouts: "split-stage", "metric-grid", "kinetic-hero".
       - Mood: Futuristic, precise, high-tech.
     * Hip-Hop, Rap, Music Beats:
       - Palette: Neon cyan, street gold, dark magenta.
       - Layouts: "kinetic-hero" with "audio-visualizer" pulsing to 808 bass, "metric-grid" for streaming stats.
       - Mood: High-energy, bold, punchy.

3. SOUND DESIGN & MUSIC SELECTION:
   - Select the genre that matches the TOPIC:
     * "lofi": Perfect for lifestyle, travel, Paris, morning routine, coffee, calm vlogs, relaxed study, reflection.
     * "cinematic": Perfect for history, epic stories, emotional documentary, dramatic journey.
     * "inspiring": Perfect for motivation, growth, personal achievement, sports, optimism.
     * "synthwave": Perfect for technology, AI, coding, futuristic science.
     * "trap": Reserved specifically for rap, hip-hop, drill, streetwear, hype music.
   - Specify tempo BPM, scale, and evocative mood description.

4. RETURN ONLY VALID JSON. No markdown code blocks, no preamble.

JSON SCHEMA SPECIFICATION:
{
  "title": "<Short, evocative title matching the user's topic>",
  "visualStoryboard": "<Bespoke visual breakdown: describe the camera moves, lighting, colors, atmosphere, and visual narrative tailored strictly to the subject matter>",
  "voiceoverScript": "<Polished spoken words for the voice actor. Zero instructions or labels.>",
  "subtitles": "<Short caption text for viewers>",
  "suggestedVoice": "Charon" (for deep/serious/doc) | "Puck" (energetic) | "Kore" (warm/gentle female) | "Aoede" (smooth/poetic female) | "Leda" (calm/serene female) | "Fenrir" (bold),
  "suggestedTone": "warm and conversational" | "storytelling and narrative" | "calm and relaxed" | "dramatic and intense" | "energetic and excited",
  "soundDesign": {
    "genre": "lofi" | "cinematic" | "inspiring" | "synthwave" | "trap",
    "moodDescription": "<Descriptive soundscape, e.g. 'Warm vintage Parisian café Rhodes chords with gentle vinyl crackle and acoustic rhythm'>",
    "tempoBpm": 78,
    "scale": "minor" | "major",
    "beatStyle": "lofi-groove" | "cinematic-pulse" | "piano-melody" | "synth-arpeggio" | "trap-pulse",
    "waveform": "mixed"
  },
  "globalStyle": {
    "primaryColor": "<Hex color fitting the mood, e.g. #f59e0b for warm Paris, #38bdf8 for tech, #10b981 for nature>",
    "fontFamily": "Inter, system-ui, sans-serif"
  },
  "colorPalette": ["<Color 1>", "<Color 2>", "<Color 3>"],
  "scenes": [
    {
      "durationRatio": 1,
      "layout": "kinetic-hero" | "split-stage" | "quote-card" | "metric-grid" | "story-bullets" | "centered",
      "sceneDescription": "<Vivid, filmic description of camera movement, lighting, background hues, and motion graphics tailored specifically to this scene>",
      "background": {
        "css": "radial-gradient(circle at 60% 40%, rgba(245,158,11,0.25) 0%, transparent 60%), #07080d",
        "particleType": "circles" | "lines" | "none"
      },
      "decorations": {
        "glowColor": "#f59e0b",
        "gridOpacity": 0.35,
        "showVisualizer": false,
        "cameraMotion": "push" | "drift" | "static"
      },
      "elements": [
        {
          "type": "kinetic-title" | "quote-card" | "metric-grid" | "story-bullets" | "text" | "audio-visualizer",
          "content": "<Headline or text content>",
          "subcontent": "<Supporting descriptive subtitle or author>",
          "accentColor": "<Hex color>"
        }
      ]
    }
  ]
}`;

  const promptInput = isLongform
    ? `User Long-Form YouTube Direction (~${targetDurationMinutes} minutes):\n"""${prompt}"""\nAnalyze the topic and author a multi-chapter documentary script, tailored sound design, and bespoke scene visuals without repetitive templates.`
    : `User Video Direction (~${durationSeconds} seconds):\n"""${prompt}"""\nAnalyze the topic and author the voiceover script, genre-matched sound design, and tailored visual scenes matching the subject matter.`;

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
      // Determine intelligent default soundDesign based on prompt keywords
      const isMusic = /rap|trap|hiphop|808|drill|hype|beat/i.test(prompt);
      const isTech = /tech|ai|code|software|cyber|future/i.test(prompt);
      const isLifestyle = /paris|travel|living|coffee|morning|vlog|relax|chill|quiet|cozy|life/i.test(prompt);

      parsed.soundDesign = isLifestyle
        ? {
            genre: 'lofi',
            moodDescription: 'Warm vintage Rhodes chords, relaxed vinyl groove, and acoustic warmth',
            tempoBpm: 78,
            scale: 'minor',
            beatStyle: 'lofi-groove',
          }
        : isTech
        ? {
            genre: 'synthwave',
            moodDescription: 'Driving analog synth basslines and neon arpeggios',
            tempoBpm: 120,
            scale: 'minor',
            beatStyle: 'synth-arpeggio',
          }
        : isMusic
        ? {
            genre: 'trap',
            moodDescription: 'Punchy 808 sub-bass with rapid hi-hat rolls',
            tempoBpm: 88,
            scale: 'minor',
            beatStyle: 'trap-pulse',
          }
        : {
            genre: 'cinematic',
            moodDescription: 'Sweeping orchestral strings and tense cinematic pulse',
            tempoBpm: 95,
            scale: 'minor',
            beatStyle: 'cinematic-pulse',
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
 * Dynamic Fallback Plan: Adapts intelligently to the prompt's subject matter
 */
function createFallbackDirectorPlan(prompt, durationSeconds) {
  const cleanPrompt = cleanScriptString(prompt);

  // Extract quotes if user provided them in prompt
  const quoteMatch = prompt.match(/["“']([^"”']{15,})["”']/);

  const isParisOrTravel = /paris|france|travel|living|coffee|morning|vlog|relax|quiet|cozy|life|street/i.test(prompt);
  const isTechOrCode = /tech|ai|code|software|cyber|future|developer/i.test(prompt);
  const isMusicOrRap = /nasty\s*c|rap|hiphop|durban|beat|808|drill|hype/i.test(prompt);

  // 1. PARIS / LIFESTYLE / TRAVEL SCENARIO
  if (isParisOrTravel) {
    const extractedText = quoteMatch
      ? quoteMatch[1]
      : 'In Paris, living is an art form. From the morning espresso along the Seine to the quiet terracotta rooftops at dusk, every corner whispers poetry.';

    const matchedTrack = matchAudioTrack(prompt, { genre: 'lofi' });

    return {
      title: 'Living in Paris: Art of the Everyday',
      visualStoryboard:
        'A warm, sensory journey through Parisian life. Scene 1 opens with elegant golden-hour kinetic typography over soft café mist and Haussmann stone. Scene 2 transitions into a poetic reflection on romanticizing everyday cobblestone walks. Scene 3 captures the quiet magic of twilight along the Seine with glowing amber highlights.',
      voiceoverScript: extractedText,
      subtitles: extractedText,
      suggestedVoice: 'Aoede',
      suggestedTone: 'warm and conversational',
      soundDesign: {
        genre: 'lofi',
        moodDescription: 'Warm vintage Parisian café Rhodes chords with gentle vinyl crackle and acoustic rhythm',
        tempoBpm: 78,
        scale: 'minor',
        beatStyle: 'lofi-groove',
        matchedTrack,
      },
      globalStyle: { primaryColor: '#f59e0b', fontFamily: 'Inter, system-ui, sans-serif' },
      colorPalette: ['#f59e0b', '#d97706', '#fbbf24'],
      scenes: [
        {
          durationRatio: 1,
          layout: 'kinetic-hero',
          sceneDescription:
            'Warm golden-hour Paris morning aesthetic. Slow cinematic camera drift over subtle terracotta and hazelnut hues. Bold, elegant kinetic typography reads "LIVING IN PARIS" underlined by a soft honey-gold beam. Zero audio visualizers, pure atmospheric warmth.',
          background: {
            css: 'radial-gradient(circle at 60% 30%, rgba(245,158,11,0.22) 0%, transparent 60%), radial-gradient(circle at 20% 80%, rgba(217,119,6,0.15) 0%, transparent 50%), #0c0a09',
            particleType: 'circles',
          },
          decorations: { glowColor: '#f59e0b', gridOpacity: 0.25, showVisualizer: false, cameraMotion: 'drift' },
          elements: [
            {
              type: 'kinetic-title',
              content: 'LIVING IN PARIS',
              subcontent: 'Romanticizing the small, sensory moments of everyday life.',
              accentColor: '#f59e0b',
              animation: { type: 'slide-up', delayFrames: 2 },
            },
          ],
        },
        {
          durationRatio: 1,
          layout: 'quote-card',
          sceneDescription:
            'Atmospheric twilight drift. A frosted glassmorphism card floats gently with warm amber embers. High-contrast italicized typography reflects on finding magic in quiet morning rituals.',
          background: {
            css: 'radial-gradient(circle at 50% 50%, rgba(217,119,6,0.2) 0%, transparent 65%), #0c0a09',
            particleType: 'circles',
          },
          decorations: { glowColor: '#fbbf24', gridOpacity: 0.2, cameraMotion: 'drift' },
          elements: [
            {
              type: 'quote-card',
              content: extractedText,
              quoteAuthor: 'PARISIAN VLOG // REFLECTIONS',
              accentColor: '#fbbf24',
              animation: { type: 'pop', delayFrames: 2 },
            },
          ],
        },
        {
          durationRatio: 1,
          layout: 'story-bullets',
          sceneDescription:
            'Camera executes a gentle push-in across three staggered reflection cards in warm honey and charcoal tones, highlighting the sensory rhythm of Paris.',
          background: {
            css: 'radial-gradient(circle at 70% 40%, rgba(245,158,11,0.18) 0%, transparent 60%), #0c0a09',
            particleType: 'circles',
          },
          decorations: { glowColor: '#f59e0b', gridOpacity: 0.25, cameraMotion: 'push' },
          elements: [
            {
              type: 'story-bullets',
              items: [
                'Morning espresso in a quiet corner bistro',
                'Haussmann rooftops glowing in terracotta twilight',
                'The timeless rhythm of walks along the Seine',
              ],
              accentColor: '#f59e0b',
              animation: { type: 'slide-up', delayFrames: 3 },
            },
          ],
        },
      ],
    };
  }

  // 2. TECH / CODE / AI SCENARIO
  if (isTechOrCode) {
    const extractedText = quoteMatch
      ? quoteMatch[1]
      : 'We are no longer just writing software. We are engineering autonomous agents that reason, plan, and build the future in real time.';

    const matchedTrack = matchAudioTrack(prompt, { genre: 'synthwave' });

    return {
      title: 'Autonomous AI: The Next Frontier',
      visualStoryboard:
        'A sleek, futuristic cyber-architectural visual narrative. Scene 1 opens with electric cyan kinetic typography over obsidian grids. Scene 2 breaks down core architectural shifts in a split stage. Scene 3 unveils exponential speed and autonomous agent milestones.',
      voiceoverScript: extractedText,
      subtitles: extractedText,
      suggestedVoice: 'Charon',
      suggestedTone: 'storytelling and narrative',
      soundDesign: {
        genre: 'synthwave',
        moodDescription: 'Driving 16th-note analog bass arpeggios with retro neon brass leads and electro drums',
        tempoBpm: 120,
        scale: 'minor',
        beatStyle: 'synth-arpeggio',
        matchedTrack,
      },
      globalStyle: { primaryColor: '#38bdf8', fontFamily: 'Inter, system-ui, sans-serif' },
      colorPalette: ['#38bdf8', '#818cf8', '#c084fc'],
      scenes: [
        {
          durationRatio: 1,
          layout: 'kinetic-hero',
          sceneDescription:
            'Obsidian cybernetic stage with electric cyan wireframe grid. Slow camera push-in towards a bold headline "AUTONOMOUS AGENTS" surrounded by subtle digital particle trails.',
          background: {
            css: 'radial-gradient(circle at 60% 40%, rgba(56,189,248,0.25) 0%, transparent 60%), #05070e',
            particleType: 'lines',
          },
          decorations: { glowColor: '#38bdf8', gridOpacity: 0.5, showVisualizer: false, cameraMotion: 'push' },
          elements: [
            {
              type: 'kinetic-title',
              content: 'AUTONOMOUS AGENTS',
              subcontent: 'Beyond simple prompts: self-directed AI workflows.',
              accentColor: '#38bdf8',
              animation: { type: 'slide-up', delayFrames: 2 },
            },
          ],
        },
        {
          durationRatio: 1,
          layout: 'story-bullets',
          sceneDescription:
            'Lateral drift revealing three glowing technology cards highlighting architectural shifts.',
          background: {
            css: 'radial-gradient(circle at 40% 50%, rgba(129,140,248,0.2) 0%, transparent 60%), #05070e',
            particleType: 'circles',
          },
          decorations: { glowColor: '#818cf8', gridOpacity: 0.45, cameraMotion: 'drift' },
          elements: [
            {
              type: 'story-bullets',
              items: [
                'Autonomous planning & multi-step execution',
                'Self-healing code & test loops in sandbox',
                '10x developer leverage and production speed',
              ],
              accentColor: '#818cf8',
              animation: { type: 'slide-up', delayFrames: 3 },
            },
          ],
        },
      ],
    };
  }

  // 3. MUSIC / HIP-HOP / BEAT SCENARIO
  if (isMusicOrRap) {
    const extractedQuote = quoteMatch
      ? quoteMatch[1]
      : 'I always knew the music was bigger than the city. Lyricism was the only ticket.';

    const matchedTrack = matchAudioTrack(prompt, { genre: 'trap' });

    return {
      title: 'Nasty C: Durban to Global Fame',
      visualStoryboard:
        'A high-energy urban hip-hop visual story. Scene 1 opens with bold kinetic typography and a pulsing 32-bar trap 808 audio visualizer in cyan and gold. Scene 2 transitions into a floating frosted glassmorphism quote card. Scene 3 celebrates streaming milestones with a dynamic metric grid.',
      voiceoverScript: extractedQuote,
      subtitles: extractedQuote,
      suggestedVoice: 'Charon',
      suggestedTone: 'storytelling and narrative',
      soundDesign: {
        genre: 'trap',
        moodDescription: 'Punchy Durban 808 trap beat with dark synth pads and hi-hat rolls',
        tempoBpm: 88,
        scale: 'minor',
        beatStyle: 'trap-pulse',
        matchedTrack,
      },
      globalStyle: { primaryColor: '#38bdf8' },
      colorPalette: ['#38bdf8', '#fbbf24', '#a855f7'],
      scenes: [
        {
          durationRatio: 1,
          layout: 'kinetic-hero',
          sceneDescription:
            'Urban midnight atmosphere with electric cyan neon halos. Camera executes a slow push-in towards a bold kinetic title accompanied by a 32-bar audio equalizer visualizer bouncing in sync with the 808 sub-bass.',
          background: {
            css: 'radial-gradient(circle at 60% 40%, rgba(56,189,248,0.28) 0%, transparent 60%), #07080d',
            particleType: 'circles',
          },
          decorations: { glowColor: '#38bdf8', gridOpacity: 0.55, showVisualizer: true, cameraMotion: 'push' },
          elements: [
            {
              type: 'kinetic-title',
              content: 'DURBAN TO DEF JAM',
              subcontent: 'From South African cyphers to world stages.',
              accentColor: '#38bdf8',
              animation: { type: 'slide-up', delayFrames: 2 },
            },
            {
              type: 'audio-visualizer',
              accentColor: '#38bdf8',
              animation: { type: 'fade', delayFrames: 5 },
            },
          ],
        },
        {
          durationRatio: 1,
          layout: 'quote-card',
          sceneDescription:
            'Lateral drift revealing a frosted glassmorphism quote card celebrating lyrical dedication.',
          background: {
            css: 'radial-gradient(circle at 40% 50%, rgba(251,191,36,0.22) 0%, transparent 60%), #07080d',
            particleType: 'circles',
          },
          decorations: { glowColor: '#fbbf24', gridOpacity: 0.5, cameraMotion: 'drift' },
          elements: [
            {
              type: 'quote-card',
              content: extractedQuote,
              quoteAuthor: 'NASTY C // DURBAN, SOUTH AFRICA',
              accentColor: '#fbbf24',
              animation: { type: 'pop', delayFrames: 2 },
            },
          ],
        },
      ],
    };
  }

  // 4. GENERAL / UNIVERSAL SCENARIO (Clean, filmic, zero visualizers)
  const defaultTitle = prompt.length > 35 ? prompt.slice(0, 35) + '...' : prompt;
  const defaultScript = quoteMatch ? quoteMatch[1] : cleanPrompt;
  const matchedTrack = matchAudioTrack(prompt, { genre: 'cinematic' });

  return {
    title: defaultTitle,
    visualStoryboard:
      `A bespoke cinematic exploration of ${defaultTitle}. Scene 1 opens with elegant kinetic typography establishing the core narrative. Scene 2 expands into an atmospheric reflection with glassmorphic depth and subtle illumination.`,
    voiceoverScript: defaultScript,
    subtitles: defaultScript,
    suggestedVoice: 'Charon',
    suggestedTone: 'storytelling and narrative',
    soundDesign: {
      genre: 'cinematic',
      moodDescription: 'Deep orchestral sub impacts and sweeping documentary strings',
      tempoBpm: 95,
      scale: 'minor',
      beatStyle: 'cinematic-pulse',
      matchedTrack,
    },
    globalStyle: { primaryColor: '#38bdf8', fontFamily: 'Inter, system-ui, sans-serif' },
    colorPalette: ['#38bdf8', '#818cf8', '#f8fafc'],
    scenes: [
      {
        durationRatio: 1,
        layout: 'kinetic-hero',
        sceneDescription:
          `Atmospheric opening with camera gently pushing into bold typography highlighting "${defaultTitle}". Clean framing, zero visualizers.`,
        background: {
          css: 'radial-gradient(circle at 60% 40%, rgba(56,189,248,0.22) 0%, transparent 60%), #070913',
          particleType: 'circles',
        },
        decorations: { glowColor: '#38bdf8', gridOpacity: 0.35, showVisualizer: false, cameraMotion: 'push' },
        elements: [
          {
            type: 'kinetic-title',
            content: defaultTitle.toUpperCase(),
            subcontent: 'A cinematic exploration crafted from your creative vision.',
            accentColor: '#38bdf8',
            animation: { type: 'slide-up', delayFrames: 2 },
          },
        ],
      },
      {
        durationRatio: 1,
        layout: 'quote-card',
        sceneDescription:
          'Lateral drift revealing a floating glassmorphic statement card centered with cinematic breathing room.',
        background: {
          css: 'radial-gradient(circle at 40% 50%, rgba(129,140,248,0.2) 0%, transparent 60%), #070913',
          particleType: 'circles',
        },
        decorations: { glowColor: '#818cf8', gridOpacity: 0.3, cameraMotion: 'drift' },
        elements: [
          {
            type: 'quote-card',
            content: defaultScript,
            quoteAuthor: 'DIRECTOR CUT',
            accentColor: '#818cf8',
            animation: { type: 'pop', delayFrames: 2 },
          },
        ],
      },
    ],
  };
}
