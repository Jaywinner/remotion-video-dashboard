const STORY_MEDIA_TYPES = new Set(['image', 'video', 'animation']);
const LEGACY_MEDIA_SEQUENCE = ['animation', 'video', 'image', 'animation', 'video', 'animation', 'image', 'video'];
const DEFAULT_STORY_ART_STYLE =
  'Original 2D animated series look, bold expressive linework, flat cel colors, distinctive character silhouettes, painterly backgrounds, and cinematic shot composition';

function isSentenceEnd(token) {
  return /[.!?]["'”’)\]]*$/.test(token);
}

function alignNarrationToScenes(scenes, narration) {
  const words = narration.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0 || scenes.length === 0) return scenes;

  let wordOffset = 0;
  return scenes.map((scene, index) => {
    const scenesLeft = scenes.length - index;
    if (wordOffset >= words.length) {
      return { ...scene, narrationCue: '', durationRatio: 1 };
    }

    const minEnd = wordOffset + 1;
    const maxEnd = Math.max(minEnd, words.length - (scenesLeft - 1));
    const targetEnd = Math.max(
      minEnd,
      Math.min(maxEnd, wordOffset + Math.max(1, Math.round((words.length - wordOffset) / scenesLeft)))
    );
    let sentenceEnd = -1;
    let sentenceDistance = Infinity;

    for (let end = wordOffset + 1; end <= maxEnd; end++) {
      if (isSentenceEnd(words[end - 1]) && Math.abs(end - targetEnd) < sentenceDistance) {
        sentenceEnd = end;
        sentenceDistance = Math.abs(end - targetEnd);
      }
    }

    const end = index === scenes.length - 1
      ? words.length
      : sentenceEnd > 0
        ? sentenceEnd
        : targetEnd;
    const narrationCue = words.slice(wordOffset, end).join(' ');
    wordOffset = end;

    return {
      ...scene,
      narrationCue,
      durationRatio: Math.max(1, narrationCue.split(/\s+/).filter(Boolean).length),
    };
  });
}

export function prepareStoryPlan(plan) {
  if (!plan || !Array.isArray(plan.scenes)) return plan;

  const visualDirection = plan.visualDirection && typeof plan.visualDirection === 'object'
    ? { ...plan.visualDirection }
    : {};
  visualDirection.artStyle =
    visualDirection.artStyle || DEFAULT_STORY_ART_STYLE;
  visualDirection.recurringMotifs = Array.isArray(visualDirection.recurringMotifs)
    ? visualDirection.recurringMotifs
    : [];

  visualDirection.colorPalette = Array.isArray(visualDirection.colorPalette)
    ? visualDirection.colorPalette
    : Array.isArray(plan.colorPalette)
      ? plan.colorPalette
      : [];
  const scenes = plan.scenes
    .filter((scene) => scene && typeof scene === 'object')
    .map((scene, index) => ({
      ...scene,
      characters: Array.isArray(scene.characters)
        ? scene.characters.filter((name) => typeof name === 'string')
        : [],
      mediaType: STORY_MEDIA_TYPES.has(scene.mediaType)
        ? scene.mediaType
        : LEGACY_MEDIA_SEQUENCE[index % LEGACY_MEDIA_SEQUENCE.length],
    }));
  const recurringCharacters = Array.isArray(plan.recurringCharacters)
    ? plan.recurringCharacters
        .filter(
          (character) =>
            character &&
            typeof character.name === 'string' &&
            typeof character.visualDescription === 'string'
        )
        .slice(0, 4)
    : [];
  const narration = String(plan.voiceoverScript || plan.subtitles || '');

  return {
    ...plan,
    visualDirection,
    recurringCharacters,
    scenes: alignNarrationToScenes(scenes, narration),
  };
}

export function getUnresolvedStorySceneNumbers(scenes) {
  if (!Array.isArray(scenes)) return [];
  return scenes.reduce((unresolved, scene, index) => {
    if (!scene?.imageUrl && !scene?.videoUrl) unresolved.push(index + 1);
    return unresolved;
  }, []);
}
