const PEN_BEATS = [
  {
    stage: 'overview',
    cameraMotion: 'push',
    heading: 'A pen, part by part',
    visualLabel: 'The complete pen',
    narrationCue: 'A ballpoint pen turns a small movement into a clean line.',
    sceneDescription: 'Show the complete pen, with the barrel, clip, refill, and writing tip called out.',
  },
  {
    stage: 'exploded',
    cameraMotion: 'pull',
    heading: 'The barrel protects the refill',
    visualLabel: 'Exploded pen assembly',
    narrationCue: 'The barrel holds the refill; the clip keeps the pen close.',
    sceneDescription: 'Separate the barrel, ink refill, cap, clip, and writing tip into a clear exploded view.',
  },
  {
    stage: 'tip',
    cameraMotion: 'push',
    heading: 'A tiny ball carries the ink',
    visualLabel: 'Ballpoint writing tip',
    narrationCue: 'At the tip, a tiny ball rolls ink onto paper.',
    sceneDescription: 'Magnify the metal writing tip and its tiny rolling ball, with a small bead of ink.',
  },
  {
    stage: 'ink-flow',
    cameraMotion: 'pan-left',
    heading: 'Ink travels through the refill',
    visualLabel: 'Ink flow through refill',
    narrationCue: 'The refill feeds ink to the turning ball.',
    sceneDescription: 'Show ink moving through the refill toward the rolling ball at the pen tip.',
  },
  {
    stage: 'writing',
    cameraMotion: 'pan-right',
    heading: 'Parts working together',
    visualLabel: 'The pen writes',
    narrationCue: 'Together, they make writing simple.',
    sceneDescription: 'Show the assembled pen drawing a smooth line across paper.',
  },
];

export function createLocalPenExplainer(prompt, {
  templateStyle = 'motion-graphics',
  aspectRatio = '16:9',
  durationSeconds = 15,
  isLongform = false,
} = {}) {
  if (templateStyle !== 'motion-graphics' || isLongform || typeof prompt !== 'string') {
    return null;
  }

  const mentionsPen = /\b(pen|ballpoint)\b/i.test(prompt);
  const asksForExplanation =
    /\b(parts?|components?|inside|how .{0,30} work(?:s|ing)?|explain(?:er)?|anatomy|breakdown|mechanism|dissect|different|taking .{0,20} apart)\b/i.test(prompt);
  const unsupportedPenType = /\b(fountain|gel)\s+pen\b/i.test(prompt);
  if (!mentionsPen || !asksForExplanation || unsupportedPenType) return null;

  const voiceoverScript = PEN_BEATS.map((beat) => beat.narrationCue).join(' ');
  const wordCount = voiceoverScript.split(/\s+/).filter(Boolean).length;
  const estimatedNarrationSeconds = Math.ceil((wordCount / 150) * 60);
  const minimumDuration = Math.max(Number(durationSeconds) || 15, estimatedNarrationSeconds);

  return {
    templateStyle: 'motion-graphics',
    visualEngine: 'remotion-local',
    localExplainerType: 'pen',
    aspectRatio,
    title: 'How a Ballpoint Pen Works',
    visualStoryboard: 'A cohesive Remotion-drawn technical explainer: identify the pen, separate its parts, magnify the rolling ball, trace the ink, then show the pen writing.',
    voiceoverScript,
    subtitles: '',
    suggestedDurationSeconds: minimumDuration,
    suggestedVoice: 'Charon',
    suggestedTone: 'serious and professional',
    soundDesign: {
      genre: 'inspiring',
      moodDescription: 'Quiet, light instrumental bed that stays under the explanation.',
      tempoBpm: 90,
      scale: 'major',
      beatStyle: 'piano-melody',
    },
    globalStyle: { primaryColor: '#38bdf8', fontFamily: 'Inter, system-ui, sans-serif' },
    colorPalette: ['#0b1220', '#38bdf8', '#e2e8f0'],
    scenes: PEN_BEATS.map((beat, index) => ({
      durationRatio: beat.narrationCue.split(/\s+/).length,
      layout: 'centered',
      sceneDescription: beat.sceneDescription,
      narrationCue: beat.narrationCue,
      visualLabel: beat.visualLabel,
      remotionVisual: { type: 'pen-explainer', stage: beat.stage, heading: beat.heading },
      transition: index > 0
        ? { type: 'cross-dissolve', color: '#38bdf8', durationFrames: 8 }
        : undefined,
      canvas: {
        mode: 'dark',
        background: '#0b1220',
        textColor: '#f8fafc',
        accentColor: '#38bdf8',
      },
      decorations: { cameraMotion: beat.cameraMotion },
      elements: [],
    })),
  };
}

export function synchronizePenNarration(plan) {
  if (plan?.visualEngine !== 'remotion-local' || plan.localExplainerType !== 'pen') {
    return plan;
  }

  const script = String(plan.voiceoverScript || '').trim();
  if (!script || !Array.isArray(plan.scenes) || !plan.scenes.length) return plan;

  const sentences = (script.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || []).map((part) => part.trim());
  const clauses = (script.match(/[^,;.!?]+[,;.!?]*|[,;.!?]+/g) || []).map((part) => part.trim()).filter(Boolean);
  const words = script.split(/\s+/).filter(Boolean);
  const sceneCount = plan.scenes.length;
  const units = sentences.length >= sceneCount
    ? sentences
    : clauses.length >= sceneCount
      ? clauses
      : words;
  const cueUnits = Array.from({ length: sceneCount }, () => []);

  if (units.length < sceneCount) {
    units.forEach((unit, index) => {
      cueUnits[index].push(unit);
    });
  } else {
    let unitOffset = 0;
    for (let sceneIndex = 0; sceneIndex < sceneCount; sceneIndex += 1) {
      const remainingScenes = sceneCount - sceneIndex;
      const remainingUnits = units.length - unitOffset;
      if (sceneIndex === sceneCount - 1) {
        cueUnits[sceneIndex] = units.slice(unitOffset);
        break;
      }

      const maxUnits = remainingUnits - remainingScenes + 1;
      const targetWords = units
        .slice(unitOffset)
        .join(' ')
        .split(/\s+/)
        .filter(Boolean).length / remainingScenes;
      let selectedCount = 1;
      let accumulatedWords = 0;
      let closestDistance = Infinity;
      for (let count = 1; count <= maxUnits; count += 1) {
        accumulatedWords += units[unitOffset + count - 1].split(/\s+/).filter(Boolean).length;
        const distance = Math.abs(accumulatedWords - targetWords);
        if (distance < closestDistance) {
          closestDistance = distance;
          selectedCount = count;
        }
      }
      cueUnits[sceneIndex] = units.slice(unitOffset, unitOffset + selectedCount);
      unitOffset += selectedCount;
    }
  }

  const scenes = plan.scenes.map((scene, index) => {
    const narrationCue = cueUnits[index].join(' ');
    const cueWordCount = narrationCue.split(/\s+/).filter(Boolean).length;
    return {
      ...scene,
      narrationCue,
      durationRatio: Math.max(1, cueWordCount),
    };
  });

  return {
    ...plan,
    suggestedDurationSeconds: Math.max(
      Number(plan.suggestedDurationSeconds) || 0,
      Math.ceil((words.length / 150) * 60)
    ),
    scenes,
  };
}
