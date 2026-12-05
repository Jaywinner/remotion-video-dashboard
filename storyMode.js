const STORY_MEDIA_TYPES = new Set(['image', 'video', 'animation']);
const DEFAULT_STORY_ART_STYLE =
  'Original 2D cinematic illustration with expressive linework, tactile colors, distinctive environments and story objects, and painterly lighting';

function isSentenceEnd(token) {
  return /[.!?]["'”’)\]]*$/.test(token);
}

function isClauseEnd(token) {
  return /[,;:—–-]["'”’)\]]*$/.test(token);
}

export function alignNarrationToScenes(scenes, narration) {
  const cleanNarration = String(narration || '').trim();
  const words = cleanNarration.split(/\s+/).filter(Boolean);
  if (words.length === 0 || !Array.isArray(scenes) || scenes.length === 0) return scenes;

  // Preserve explicit per-scene narrationCues when they match the full voiceover words contiguously
  const explicitCues = scenes.map((s) => (typeof s?.narrationCue === 'string' ? s.narrationCue.trim() : ''));
  if (explicitCues.every(Boolean)) {
    const joinedWords = explicitCues.join(' ').split(/\s+/).filter(Boolean);
    if (
      joinedWords.length === words.length &&
      joinedWords.every((w, idx) => w.toLowerCase() === words[idx].toLowerCase())
    ) {
      return scenes.map((scene, idx) => ({
        ...scene,
        narrationCue: explicitCues[idx],
        durationRatio: Math.max(1, explicitCues[idx].split(/\s+/).filter(Boolean).length),
      }));
    }
  }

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
    let clauseEnd = -1;
    let clauseDistance = Infinity;

    for (let end = wordOffset + 1; end <= maxEnd; end++) {
      const token = words[end - 1];
      const dist = Math.abs(end - targetEnd);
      if (isSentenceEnd(token) && dist < sentenceDistance) {
        sentenceEnd = end;
        sentenceDistance = dist;
      } else if (isClauseEnd(token) && dist < clauseDistance) {
        clauseEnd = end;
        clauseDistance = dist;
      }
    }

    const end = index === scenes.length - 1
      ? words.length
      : sentenceEnd > 0
        ? sentenceEnd
        : clauseEnd > 0
          ? clauseEnd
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
  const rawScenes = plan.scenes
    .filter((scene) => scene && typeof scene === 'object')
    .map((scene, index) => ({
      ...scene,
      characters: Array.isArray(scene.characters)
        ? scene.characters.filter((name) => typeof name === 'string')
        : [],
      mediaType: STORY_MEDIA_TYPES.has(scene.mediaType)
        ? scene.mediaType
        : index === Math.floor(plan.scenes.length / 2)
          ? 'video'
          : 'image',
    }));
  const movingSceneIndexes = rawScenes
    .map((scene, index) => (scene.mediaType === 'video' || scene.mediaType === 'animation' ? index : -1))
    .filter((index) => index >= 0);
  const preferredMovingSceneIndex = movingSceneIndexes.reduce(
    (preferred, index) =>
      Math.abs(index - (rawScenes.length - 1) / 2) <
      Math.abs(preferred - (rawScenes.length - 1) / 2)
        ? index
        : preferred,
    movingSceneIndexes[0] ?? -1
  );
  const scenes = rawScenes.map((scene, index) => ({
    ...scene,
    mediaType:
      (scene.mediaType === 'video' || scene.mediaType === 'animation') &&
      index !== preferredMovingSceneIndex
        ? 'image'
        : scene.mediaType,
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
