import { GoogleGenAI } from '@google/genai';

/**
 * AI Script Generator
 * Uses Gemini to generate structured multi-chapter scripts for long-form videos.
 */

const SCRIPT_MODEL = 'gemini-3.5-flash';

/**
 * Generate a full video script with chapters from a topic.
 * @param {Object} options
 * @param {string} options.apiKey - Gemini API key
 * @param {string} options.topic - Video topic/subject
 * @param {number} options.targetDurationMinutes - Target video length in minutes
 * @param {string} options.tone - Narrative tone (e.g., 'educational', 'entertaining', 'dramatic')
 * @param {string} options.style - Visual style preference
 * @param {number} options.numSpeakers - Number of speakers (1 or 2)
 * @param {string[]} options.speakerNames - Names for multi-speaker scripts
 * @returns {Promise<Object>} Structured script with chapters
 */
export async function generateScript({
  apiKey,
  topic,
  targetDurationMinutes = 10,
  tone = 'engaging and conversational',
  style = 'modern dark tech',
  numSpeakers = 1,
  speakerNames = ['Narrator'],
}) {
  const client = new GoogleGenAI({ apiKey });

  // Calculate chapter count based on target duration
  // Each chapter should be about 30-90 seconds of narration
  const chapterCount = Math.max(3, Math.min(60, Math.ceil(targetDurationMinutes * 1.2)));
  const wordsPerChapter = Math.round((targetDurationMinutes * 150) / chapterCount);

  const speakerInstruction = numSpeakers > 1
    ? `This is a ${numSpeakers}-speaker script. Speakers: ${speakerNames.join(', ')}. 
       Each narration segment should specify which speaker is talking using the format "SPEAKER_NAME: dialogue text".
       Create natural back-and-forth conversation between the speakers.`
    : `This is a single-speaker narration by "${speakerNames[0]}".`;

  const systemPrompt = `You are a professional YouTube scriptwriter and content creator.
You write engaging, well-researched scripts that keep viewers watching.

Your scripts follow these rules:
- Hook the viewer in the first 10 seconds
- Use storytelling techniques (tension, curiosity, payoff)
- Include specific facts, numbers, and details
- Each chapter transitions smoothly to the next
- End with a compelling conclusion

${speakerInstruction}

Return ONLY valid JSON (no markdown fences, no extra text) with this exact schema:
{
  "title": "Video title",
  "description": "YouTube description (2-3 sentences)",
  "totalChapters": ${chapterCount},
  "estimatedMinutes": ${targetDurationMinutes},
  "chapters": [
    {
      "chapterNumber": 1,
      "title": "Chapter title",
      "narration": "Full narration text for this chapter (~${wordsPerChapter} words). This is what will be spoken aloud.",
      "visualDescription": "Describe the ideal visual scene/mood for this chapter (colors, layout, key visual elements, animations)",
      "mood": "emotional tone for this chapter",
      "elements": [
        {
          "type": "text" | "badge" | "card" | "metric",
          "content": "Key visual text to show on screen",
          "style": { "fontSize": 72, "fontWeight": 900, "color": "#ffffff" }
        }
      ],
      "background": {
        "css": "CSS gradient or color for the scene background"
      }
    }
  ]
}`;

  const interaction = await client.interactions.create({
    model: SCRIPT_MODEL,
    system_instruction: systemPrompt,
    input: `Create a ${targetDurationMinutes}-minute YouTube video script about:

"${topic}"

Tone: ${tone}
Visual style: ${style}
Number of chapters: ${chapterCount}
Words per chapter: approximately ${wordsPerChapter}

Make it engaging enough for maximum YouTube watch time. Use hooks, cliffhangers between chapters, and compelling storytelling.`,
    store: false,
  });

  const rawText = interaction.output_text || '';
  let cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  if (!cleaned) {
    console.warn('Script generation returned empty, using fallback');
    return generateFallbackScript(topic, chapterCount, targetDurationMinutes);
  }

  try {
    const script = JSON.parse(cleaned);
    // Validate and ensure structure
    if (!script.chapters || !Array.isArray(script.chapters) || script.chapters.length === 0) {
      throw new Error('No chapters in script');
    }
    return script;
  } catch (err) {
    console.error('Script JSON parse failed:', err.message);
    return generateFallbackScript(topic, chapterCount, targetDurationMinutes);
  }
}

/**
 * Generate a fallback script when AI fails
 */
function generateFallbackScript(topic, chapterCount, targetDurationMinutes) {
  const chapters = [];
  for (let i = 0; i < Math.min(chapterCount, 5); i++) {
    chapters.push({
      chapterNumber: i + 1,
      title: i === 0 ? `Introduction to ${topic}` : `${topic} - Part ${i + 1}`,
      narration: i === 0
        ? `Welcome to this deep dive into ${topic}. In this video, we'll explore everything you need to know. Let's get started.`
        : `Continuing our exploration of ${topic}, there's even more to discover. Let's keep going.`,
      visualDescription: 'Dark gradient background with glowing accents, centered text with smooth animations',
      mood: 'engaging',
      elements: [
        {
          type: 'text',
          content: i === 0 ? topic : `${topic} - Part ${i + 1}`,
          style: { fontSize: 72, fontWeight: 900, color: '#ffffff' },
        },
      ],
      background: {
        css: `radial-gradient(circle at ${30 + i * 10}% ${30 + i * 5}%, rgba(56,189,248,0.25) 0%, transparent 60%), #07080d`,
      },
    });
  }

  return {
    title: topic,
    description: `An in-depth look at ${topic}.`,
    totalChapters: chapters.length,
    estimatedMinutes: targetDurationMinutes,
    chapters,
  };
}

/**
 * Parse multi-speaker narration text into structured turns.
 * Input format: "SPEAKER_NAME: dialogue text"
 * @param {string} narration - Raw narration text
 * @param {string[]} speakerNames - Known speaker names
 * @returns {Array<{speaker: string, text: string}>}
 */
export function parseNarrationTurns(narration, speakerNames = ['Narrator']) {
  if (speakerNames.length <= 1) {
    return [{ speaker: speakerNames[0] || 'Narrator', text: narration }];
  }

  const turns = [];
  const speakerPattern = new RegExp(`^(${speakerNames.join('|')}):\\s*`, 'im');
  const lines = narration.split('\n').filter(l => l.trim());

  let currentSpeaker = speakerNames[0];
  let currentText = '';

  for (const line of lines) {
    const match = line.match(speakerPattern);
    if (match) {
      // Save previous turn
      if (currentText.trim()) {
        turns.push({ speaker: currentSpeaker, text: currentText.trim() });
      }
      currentSpeaker = match[1];
      currentText = line.replace(speakerPattern, '');
    } else {
      currentText += ' ' + line;
    }
  }

  // Don't forget the last turn
  if (currentText.trim()) {
    turns.push({ speaker: currentSpeaker, text: currentText.trim() });
  }

  // If no turns were parsed, treat it all as single speaker
  if (turns.length === 0) {
    turns.push({ speaker: speakerNames[0], text: narration });
  }

  return turns;
}
