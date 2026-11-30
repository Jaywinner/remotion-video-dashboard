import fs from 'fs';
import path from 'path';

// Convert scale & note intervals to frequencies
const SCALE_INTERVALS = {
  minor: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19],
  major: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19],
  pentatonic: [0, 3, 5, 7, 10, 12, 15, 17, 19, 22],
  dorian: [0, 2, 3, 5, 7, 9, 10, 12, 14, 15, 17],
  dissonant: [0, 1, 6, 7, 11, 12, 13, 18, 19],
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
};

function noteToFreq(baseHz, semitone) {
  return baseHz * Math.pow(2, semitone / 12);
}

/**
 * Universal procedural audio engine:
 * Synthesizes any audio style on demand from algorithmic parameters or textual tone descriptions.
 */
export function synthesizeCustomAudio({
  spec = {},
  durationSeconds = 15,
  outputPath,
}) {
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

  // Subchunk 1 (fmt )
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bytesPerSample * 8, 34);

  // Subchunk 2 (data)
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  const tempoBpm = Math.max(40, Math.min(220, spec.tempoBpm || 110));
  const beatsPerSec = tempoBpm / 60;
  const basePitch = Math.max(30, Math.min(440, spec.basePitchHz || 110));
  const hasNoise = spec.waveform === 'noise';
  const scaleName = spec.scale && SCALE_INTERVALS[spec.scale] ? spec.scale : 'minor';
  const intervals = SCALE_INTERVALS[scaleName];
  const beatStyle = spec.beatStyle || 'four-on-floor';
  const spread = Math.max(0, Math.min(1, spec.reverbStereoSpread ?? 0.5));
  const drive = Math.max(1, Math.min(6, spec.distortionDrive ?? 1.5));
  const sweep = spec.filterSweepSpeed || 0.2;

  let offset = 44;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;

    // Harmonic Chord & Melody Generator based on scale intervals
    const beatTime = (t * beatsPerSec) % 1;
    const measureIndex = Math.floor(t * beatsPerSec);
    const chordDegree = (measureIndex % 4) * 2;
    const rootInterval = intervals[chordDegree % intervals.length];
    const thirdInterval = intervals[(chordDegree + 2) % intervals.length];
    const fifthInterval = intervals[(chordDegree + 4) % intervals.length];

    const freqRoot = noteToFreq(basePitch, rootInterval);
    const freqThird = noteToFreq(basePitch, thirdInterval);
    const freqFifth = noteToFreq(basePitch, fifthInterval);

    // Dynamic Filter sweep
    const cutoffMod = 1 + 0.3 * Math.sin(2 * Math.PI * sweep * t);

    // Waveform synthesis
    let harmonicLayer = 0;
    if (spec.waveform === 'sawtooth') {
      harmonicLayer = (2 * ((freqRoot * t * cutoffMod) % 1) - 1) * 0.25;
    } else if (spec.waveform === 'triangle') {
      harmonicLayer = (Math.abs(4 * ((freqRoot * t * cutoffMod) % 1) - 2) - 1) * 0.3;
    } else if (spec.waveform === 'noise') {
      harmonicLayer = (Math.random() * 2 - 1) * 0.15;
    } else {
      // Warm Sine Chord + Sub Bass
      harmonicLayer =
        (Math.sin(2 * Math.PI * freqRoot * t) * 0.25 +
          Math.sin(2 * Math.PI * freqThird * t) * 0.15 +
          Math.sin(2 * Math.PI * freqFifth * t) * 0.15) *
        cutoffMod;
    }

    // Ambient drift adds slow pad chords when no drums are used
    if (beatStyle === 'ambient-drift') {
      const padRoot = Math.sin(2 * Math.PI * noteToFreq(basePitch * 0.5, rootInterval) * t) * 0.16;
      const padFifth = Math.sin(2 * Math.PI * noteToFreq(basePitch * 0.5, fifthInterval) * t) * 0.1;
      const drift = 0.5 + 0.5 * Math.sin(2 * Math.PI * 0.07 * t);
      harmonicLayer += (padRoot + padFifth) * drift;
    }

    // Melodic Arpeggio on 8th notes
    const arpIdx = Math.floor(t * beatsPerSec * 4) % intervals.length;
    const arpFreq = noteToFreq(basePitch * 2, intervals[arpIdx]);
    const arpEnv = Math.exp(-((t * beatsPerSec * 4) % 1) * 6);
    const melody = Math.sin(2 * Math.PI * arpFreq * t) * arpEnv * 0.2;

    // Rhythmic Beat Layer
    let beatSample = 0;
    if (beatStyle === 'four-on-floor') {
      const kickEnv = Math.exp(-beatTime * 16);
      const kickFreq = 120 * Math.exp(-beatTime * 20) + 40;
      beatSample = Math.sin(2 * Math.PI * kickFreq * beatTime) * kickEnv * 0.45;
    } else if (beatStyle === 'trap-pulse') {
      const pulseT = (t * beatsPerSec * 2) % 1;
      const subEnv = Math.exp(-pulseT * 8);
      beatSample = Math.sin(2 * Math.PI * 50 * pulseT) * subEnv * 0.4;
    } else if (beatStyle === 'cinematic-thud') {
      const barT = (t * (beatsPerSec / 2)) % 1;
      const thudEnv = Math.exp(-barT * 5);
      beatSample = Math.sin(2 * Math.PI * 38 * barT) * thudEnv * 0.6;
    } else if (beatStyle === 'breakbeat') {
      const syncTime = (t * beatsPerSec * 4) % 1;
      const snareEnv = Math.exp(-syncTime * 14);
      beatSample = (Math.random() * 2 - 1) * snareEnv * 0.25;
    } else if (beatStyle === 'ambient-drift') {
      beatSample = 0;
    }

    // Combine layers with overdrive / saturation
    let rawMono = harmonicLayer + melody + beatSample;
    rawMono = Math.tanh(rawMono * drive) / drive;

    // Stereo Spread (binaural detune panning)
    let leftSample = rawMono + melody * spread * 0.3;
    let rightSample = rawMono - melody * spread * 0.3;

    // Master Envelope (smooth intro & outro)
    let masterEnv = 1.0;
    if (t < 1.5) masterEnv = t / 1.5;
    if (t > durationSeconds - 2.0) masterEnv = Math.max(0, (durationSeconds - t) / 2.0);

    const lFinal = Math.max(-1, Math.min(1, leftSample * masterEnv * 0.72));
    const rFinal = Math.max(-1, Math.min(1, rightSample * masterEnv * 0.72));

    buffer.writeInt16LE(Math.floor(lFinal * 32767), offset);
    buffer.writeInt16LE(Math.floor(rFinal * 32767), offset + 2);
    offset += 4;
  }

  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(outputPath, buffer);
  return outputPath;
}
