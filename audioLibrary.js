import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VIDEO_DIR = fs.existsSync(path.join(__dirname, 'video')) ? path.join(__dirname, 'video') : path.join(__dirname, '..', 'video');
const AUDIO_LIB_DIR = path.join(VIDEO_DIR, 'public', 'audio', 'library');

export const CURATED_TRACKS = [
  {
    id: 'lofi-chill',
    name: 'Lofi Parisian Café & Chill',
    genre: 'lofi',
    bpm: 78,
    scale: 'minor',
    tags: ['paris', 'france', 'europe', 'travel', 'living', 'lifestyle', 'morning', 'coffee', 'cafe', 'bistro', 'walk', 'vlog', 'peaceful', 'lofi', 'chill', 'relax', 'calm', 'study', 'night', 'ambient', 'acoustic', 'vintage', 'warm'],
    description: 'Warm vintage Rhodes 7th chords, relaxed vinyl groove, and smooth acoustic kick-snare.',
    filename: 'lofi-chill.wav',
  },
  {
    id: 'cinematic-doc',
    name: 'Cinematic Documentary & Drama',
    genre: 'cinematic',
    bpm: 95,
    scale: 'minor',
    tags: ['documentary', 'cinema', 'drama', 'history', 'story', 'epic', 'orchestra', 'serious', 'journey', 'life', 'film', 'monument', 'culture'],
    description: 'Deep orchestral sub impacts, sweeping documentary strings, and tense cinematic pulse.',
    filename: 'cinematic-doc.wav',
  },
  {
    id: 'uplifting-inspire',
    name: 'Inspiring Journey & Growth',
    genre: 'inspiring',
    bpm: 105,
    scale: 'major',
    tags: ['inspire', 'growth', 'business', 'success', 'winning', 'life', 'journey', 'piano', 'hope', 'lifestyle', 'travel', 'beauty', 'dreams', 'sunshine', 'future', 'happy'],
    description: 'Optimistic piano arpeggio progression, warm harmonic bassline, and subtle rhythm.',
    filename: 'uplifting-inspire.wav',
  },
  {
    id: 'cyber-synth',
    name: 'Neon Cyber Synthwave',
    genre: 'synthwave',
    bpm: 120,
    scale: 'minor',
    tags: ['synthwave', 'cyber', 'tech', 'future', 'neon', 'coding', 'ai', 'retro', 'electronic', 'developer', 'code', 'software'],
    description: 'Driving 16th-note analog bass arpeggios, retro neon brass leads, and electro drums.',
    filename: 'cyber-synth.wav',
  },
  {
    id: 'trap-hiphop',
    name: 'Durban 808 Trap & Hip-Hop Beat',
    genre: 'trap',
    bpm: 88,
    scale: 'minor',
    tags: ['trap', 'hiphop', 'rap', 'nasty c', '808', 'urban', 'beat', 'durban', 'drill', 'hype', 'freestyle', 'cypher'],
    description: 'Punchy 808 sub-bass, rapid trap hi-hat rolls, crisp clap, and dark minor bell chords.',
    filename: 'trap-hiphop.wav',
  },
];

/**
 * Intelligent Audio Track Matcher:
 * Reads prompt text and sound design specs to select the most fitting music track.
 * Respects genre, topic, and subject matter without defaulting to hip-hop.
 */
export function matchAudioTrack(promptText = '', soundSpec = {}) {
  const query = `${promptText} ${soundSpec.moodDescription || ''} ${soundSpec.genre || ''} ${soundSpec.beatStyle || ''}`.toLowerCase();

  // Pick an intelligent baseline track based on subject keywords
  let defaultBaseline = CURATED_TRACKS[1]; // default to universal cinematic doc
  if (/paris|travel|living|coffee|morning|vlog|relax|chill|quiet|cozy/i.test(query)) {
    defaultBaseline = CURATED_TRACKS[0]; // lofi-chill
  } else if (/tech|ai|code|software|cyber|future/i.test(query)) {
    defaultBaseline = CURATED_TRACKS[3]; // cyber-synth
  } else if (/rap|trap|hiphop|808|drill|hype|beat/i.test(query)) {
    defaultBaseline = CURATED_TRACKS[4]; // trap-hiphop
  } else if (/inspire|motivat|success|growth|dream/i.test(query)) {
    defaultBaseline = CURATED_TRACKS[2]; // uplifting-inspire
  }

  let bestTrack = defaultBaseline;
  let maxScore = -1;

  for (const track of CURATED_TRACKS) {
    let score = 0;

    // Explicit genre match from AI Director gets top priority
    if (soundSpec.genre && soundSpec.genre.toLowerCase() === track.genre.toLowerCase()) {
      score += 25;
    }

    // Match keywords from tags
    for (const tag of track.tags) {
      if (query.includes(tag)) {
        score += 4;
      }
    }

    if (soundSpec.scale && soundSpec.scale === track.scale) score += 2;
    if (soundSpec.tempoBpm && Math.abs(soundSpec.tempoBpm - track.bpm) < 20) score += 2;

    if (score > maxScore) {
      maxScore = score;
      bestTrack = track;
    }
  }

  const filePath = path.join(AUDIO_LIB_DIR, bestTrack.filename);
  const publicUrl = `/audio/library/${bestTrack.filename}`;

  return {
    ...bestTrack,
    filePath,
    publicUrl,
    matchedScore: maxScore,
  };
}

/**
 * Procedurally generates authentic, high-quality audio loops for all library tracks if missing.
 */
export function ensureAudioLibrary() {
  if (!fs.existsSync(AUDIO_LIB_DIR)) {
    fs.mkdirSync(AUDIO_LIB_DIR, { recursive: true });
  }

  for (const track of CURATED_TRACKS) {
    const filePath = path.join(AUDIO_LIB_DIR, track.filename);
    if (!fs.existsSync(filePath)) {
      console.log(`Generating curated music track: ${track.name}...`);
      generateGenreTrack(track, filePath, 30); // 30s seamless loop
    }
  }
}

/**
 * Synthesizes a genre-specific multi-layer loop (30s)
 */
function generateGenreTrack(track, outputPath, durationSeconds = 30) {
  const sampleRate = 44100;
  const numChannels = 2;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const totalSamples = Math.floor(sampleRate * durationSeconds);
  const dataSize = totalSamples * blockAlign;
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF Header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bytesPerSample * 8, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  const bpm = track.bpm;
  const beatsPerSec = bpm / 60;
  const genre = track.genre;

  let offset = 44;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const beatPos = (t * beatsPerSec) % 1;
    const beatNum = Math.floor(t * beatsPerSec);
    const measureIndex = Math.floor(beatNum / 4);

    let left = 0;
    let right = 0;

    if (genre === 'trap') {
      // 1. 808 Sub-bass Kick (On beat 1 and syncopated beat 2.5 of 2-measure phrase)
      const subBeat = (t * beatsPerSec) % 2;
      const isKickHit = subBeat < 0.5 || (subBeat > 1.25 && subBeat < 1.75);
      if (isKickHit) {
        const kickT = (subBeat < 0.5 ? subBeat : subBeat - 1.25) * 1.5;
        const kickPitch = 90 * Math.exp(-kickT * 12) + 42;
        const kickEnv = Math.exp(-kickT * 4.5);
        const sub = Math.sin(2 * Math.PI * kickPitch * kickT) * kickEnv * 0.55;
        // 808 saturation
        const saturated = Math.tanh(sub * 2.2) * 0.5;
        left += saturated;
        right += saturated;
      }

      // 2. Trap Clap / Snare on half-time beat 3 (beatNum % 2 === 1)
      if (beatNum % 2 === 1) {
        const clapT = beatPos;
        const clapEnv = Math.exp(-clapT * 16);
        const noise = (Math.random() * 2 - 1) * 0.28;
        const tone = Math.sin(2 * Math.PI * 220 * clapT) * 0.18;
        const clap = (noise + tone) * clapEnv;
        left += clap * 0.9;
        right += clap * 1.1;
      }

      // 3. Fast Trap Hi-Hats (16th notes + 32nd roll on measure end)
      const sixteenthPos = (t * beatsPerSec * 4) % 1;
      const isRoll = measureIndex % 2 === 1 && beatNum % 4 === 3;
      const hatDiv = isRoll ? 8 : 4;
      const hatPos = (t * beatsPerSec * hatDiv) % 1;
      const hatEnv = Math.exp(-hatPos * 35);
      const hatNoise = (Math.random() * 2 - 1) * hatEnv * 0.14;
      // Stereo pan hi-hats slightly right
      left += hatNoise * 0.7;
      right += hatNoise * 1.3;

      // 4. Dark Minor Synth Bell Chords (C minor: C4, Eb4, G4, Bb4)
      const chordNotes = [
        [261.63, 311.13, 392.0], // Cm
        [233.08, 293.66, 349.23], // Bb
        [207.65, 261.63, 311.13], // Ab
        [246.94, 293.66, 369.99], // G
      ];
      const currentChord = chordNotes[measureIndex % 4];
      const arpStep = Math.floor(t * beatsPerSec * 2) % 3;
      const arpFreq = currentChord[arpStep];
      const arpEnv = Math.exp(-((t * beatsPerSec * 2) % 1) * 3);
      const bell = Math.sin(2 * Math.PI * arpFreq * t) * arpEnv * 0.2;
      left += bell * 0.8;
      right += bell * 0.9;

    } else if (genre === 'cinematic') {
      // 1. Deep Sub Impact on measure start (every 4 beats)
      const barPos = (t * (beatsPerSec / 4)) % 1;
      const impactT = barPos * (4 / beatsPerSec);
      const impactEnv = Math.exp(-impactT * 2.2);
      const impactPitch = 70 * Math.exp(-impactT * 8) + 36;
      const impact = Math.sin(2 * Math.PI * impactPitch * impactT) * impactEnv * 0.45;
      left += impact;
      right += impact;

      // 2. Sweeping String Pad Chords (D minor: D3, F3, A3, C4)
      const stringChords = [
        [146.83, 174.61, 220.0],
        [130.81, 164.81, 196.0],
        [116.54, 146.83, 174.61],
        [110.0, 138.59, 164.81],
      ];
      const chord = stringChords[measureIndex % 4];
      const swell = 0.5 + 0.5 * Math.sin(2 * Math.PI * (t * beatsPerSec * 0.25));
      const pad =
        (Math.sin(2 * Math.PI * chord[0] * t) * 0.15 +
          Math.sin(2 * Math.PI * chord[1] * t) * 0.12 +
          Math.sin(2 * Math.PI * chord[2] * t) * 0.1) *
        swell;
      left += pad * 0.9;
      right += pad * 1.1;

      // 3. Cinematic Pulse on 8th notes
      const pulsePos = (t * beatsPerSec * 2) % 1;
      const pulseEnv = Math.exp(-pulsePos * 8);
      const pulse = Math.sin(2 * Math.PI * 110 * pulsePos) * pulseEnv * 0.18;
      left += pulse;
      right += pulse;

    } else if (genre === 'lofi') {
      // 1. Warm Rhodes Electric Piano 7th Chords (Fmaj7 -> Em7 -> Dm7 -> Cmaj7)
      const rhodesChords = [
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [164.81, 196.0, 246.94, 293.66], // Em7
        [146.83, 174.61, 220.0, 261.63], // Dm7
        [130.81, 164.81, 196.0, 246.94], // Cmaj7
      ];
      const chord = rhodesChords[measureIndex % 4];
      const chordEnv = Math.exp(-beatPos * 2.5);
      const rhodes =
        (Math.sin(2 * Math.PI * chord[0] * t) * 0.14 +
          Math.sin(2 * Math.PI * chord[1] * t) * 0.11 +
          Math.sin(2 * Math.PI * chord[2] * t) * 0.09 +
          Math.sin(2 * Math.PI * chord[3] * t) * 0.08) *
        chordEnv;
      left += rhodes;
      right += rhodes;

      // 2. Vinyl crackle / tape warmth
      const crackle = (Math.random() > 0.985 ? (Math.random() * 2 - 1) * 0.08 : 0);
      left += crackle;
      right += crackle;

      // 3. Relaxed Boom-Bap Kick (Beat 1 & 2.7) and Rim Snare (Beat 2 & 4)
      if (beatNum % 2 === 1) {
        const snareEnv = Math.exp(-beatPos * 14);
        const snare = ((Math.random() * 2 - 1) * 0.15 + Math.sin(2 * Math.PI * 180 * beatPos) * 0.1) * snareEnv;
        left += snare;
        right += snare;
      }
      if (beatPos < 0.25) {
        const kickEnv = Math.exp(-beatPos * 18);
        const kick = Math.sin(2 * Math.PI * (110 * Math.exp(-beatPos * 20) + 48) * beatPos) * kickEnv * 0.35;
        left += kick;
        right += kick;
      }

    } else if (genre === 'synthwave') {
      // 1. Driving 16th-note analog bass arpeggio
      const bass16 = Math.floor(t * beatsPerSec * 4) % 4;
      const bassNotes = [55, 55, 110, 82.4];
      const bassFreq = bassNotes[bass16];
      const bassEnv = Math.exp(-((t * beatsPerSec * 4) % 1) * 8);
      // Sawtooth waveform
      const saw = (2 * ((bassFreq * t) % 1) - 1) * bassEnv * 0.25;
      left += saw;
      right += saw;

      // 2. Electro gated snare on beats 2 & 4
      if (beatNum % 2 === 1) {
        const snareEnv = Math.exp(-beatPos * 12);
        const snare = (Math.random() * 2 - 1) * snareEnv * 0.25;
        left += snare * 1.1;
        right += snare * 0.9;
      }

      // 3. Four on the floor kick
      const kickEnv = Math.exp(-beatPos * 15);
      const kick = Math.sin(2 * Math.PI * (130 * Math.exp(-beatPos * 25) + 45) * beatPos) * kickEnv * 0.45;
      left += kick;
      right += kick;

      // 4. Synth Brass Chords
      const brassChords = [
        [220.0, 261.63, 329.63],
        [196.0, 246.94, 293.66],
      ];
      const brass = brassChords[measureIndex % 2];
      const chordTone =
        (Math.sin(2 * Math.PI * brass[0] * t) + Math.sin(2 * Math.PI * brass[1] * t) + Math.sin(2 * Math.PI * brass[2] * t)) *
        0.08;
      left += chordTone;
      right += chordTone;

    } else {
      // Uplifting / Inspiring Piano
      const pianoChords = [
        [196.0, 246.94, 293.66], // G
        [146.83, 185.0, 220.0],  // D
        [164.81, 196.0, 246.94], // Em
        [130.81, 164.81, 196.0], // C
      ];
      const chord = pianoChords[measureIndex % 4];
      const arpIdx = Math.floor(t * beatsPerSec * 4) % 3;
      const arpFreq = chord[arpIdx];
      const arpEnv = Math.exp(-((t * beatsPerSec * 4) % 1) * 4);
      const piano = Math.sin(2 * Math.PI * arpFreq * 2 * t) * arpEnv * 0.22;
      left += piano * 0.85;
      right += piano * 1.15;

      const sub = Math.sin(2 * Math.PI * chord[0] * 0.5 * t) * 0.2;
      left += sub;
      right += sub;
    }

    // Master Soft Limiter / Saturation
    const drive = 1.35;
    left = Math.tanh(left * drive) / drive;
    right = Math.tanh(right * drive) / drive;

    // Loop crossfade envelope (smooth seamless 30s loop)
    let env = 1.0;
    if (t < 0.8) env = t / 0.8;
    if (t > durationSeconds - 0.8) env = Math.max(0, (durationSeconds - t) / 0.8);

    const lFinal = Math.max(-1, Math.min(1, left * env * 0.75));
    const rFinal = Math.max(-1, Math.min(1, right * env * 0.75));

    buffer.writeInt16LE(Math.floor(lFinal * 32767), offset);
    buffer.writeInt16LE(Math.floor(rFinal * 32767), offset + 2);
    offset += 4;
  }

  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(outputPath, buffer);
  return outputPath;
}
