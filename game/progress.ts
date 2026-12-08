import { LEVELS_PER_CHAPTER, levels } from './levels';

type Result = { stars: number; score: number };
export type Progress = Record<number, Result>;
// This campaign has different levels at the same IDs. Keep its scores separate from the original campaign.
const KEY = 'seed-sling:campaign:v1';
const UNLOCK_KEY = 'seed-sling:unlock-all';

export function loadAllUnlocked() {
  try {
    return localStorage.getItem(UNLOCK_KEY) === 'on';
  } catch {
    return false;
  }
}

export function saveAllUnlocked(enabled: boolean) {
  try {
    if (enabled) localStorage.setItem(UNLOCK_KEY, 'on');
    else localStorage.removeItem(UNLOCK_KEY);
  } catch {
    // Unlocks still work for the current session.
  }
}

export function loadProgress(): Progress {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return Object.fromEntries(levels.flatMap(({ id }) => {
      const result = saved?.[id];
      return result && Number.isInteger(result.stars) && result.stars >= 1 && result.stars <= 3 &&
        Number.isFinite(result.score) && result.score >= 0 ? [[id, result]] : [];
    }));
  } catch {
    return {};
  }
}

export function clearProgress() {
  try {
    localStorage.removeItem(UNLOCK_KEY);
    localStorage.removeItem(KEY);
    return true;
  } catch {
    return false;
  }
}

export function saveProgress(id: number, result: Result) {
  const progress = loadProgress();
  const old = progress[id];
  progress[id] = { stars: Math.max(old?.stars ?? 0, result.stars), score: Math.max(old?.score ?? 0, result.score) };
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    // The game is still playable when storage is unavailable.
  }
  return progress;
}

export function isLevelUnlocked(id: number, progress: Progress, allUnlocked = false) {
  if (!levels[id - 1]) return false;
  return allUnlocked || id === 1 || Boolean(progress[id - 1]);
}

export function isChapterUnlocked(chapter: number, progress: Progress, allUnlocked = false) {
  return isLevelUnlocked(chapter * LEVELS_PER_CHAPTER + 1, progress, allUnlocked);
}

export function isCampaignComplete(progress: Progress) {
  return levels.every(({ id }) => Boolean(progress[id]));
}

export function isCampaignPerfect(progress: Progress) {
  return levels.every(({ id }) => progress[id]?.stars === 3);
}

export function firstUnfinishedLevel(progress: Progress) {
  return levels.find(({ id }) => !progress[id] && isLevelUnlocked(id, progress))?.id ?? levels.length;
}
