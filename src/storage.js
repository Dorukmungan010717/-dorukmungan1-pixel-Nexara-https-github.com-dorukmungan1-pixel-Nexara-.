const MISTAKES_KEY = 'grammar-quiz-mistakes-v1';

/**
 * @typedef {{ id: string, topic: string, prompt: string, options: string[], correctIndex: number, explanation: string, chosenIndex: number, savedAt: string }} SavedMistake
 */

/** @returns {SavedMistake[]} */
export function loadMistakes() {
  try {
    const raw = localStorage.getItem(MISTAKES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** @param {SavedMistake[]} mistakes */
function saveMistakes(mistakes) {
  localStorage.setItem(MISTAKES_KEY, JSON.stringify(mistakes));
}

/**
 * @param {Omit<SavedMistake, 'savedAt' | 'chosenIndex'> & { chosenIndex: number }} mistake
 */
export function addMistake(mistake) {
  const existing = loadMistakes().filter((item) => item.id !== mistake.id);
  existing.unshift({
    ...mistake,
    savedAt: new Date().toISOString(),
  });
  saveMistakes(existing.slice(0, 100));
}

/** @param {string} id */
export function removeMistake(id) {
  saveMistakes(loadMistakes().filter((item) => item.id !== id));
}

/** @param {string} topicId */
export function clearMistakesForTopic(topicId) {
  saveMistakes(loadMistakes().filter((item) => item.topic !== topicId));
}

export function clearAllMistakes() {
  localStorage.removeItem(MISTAKES_KEY);
}

/** @param {string} [topicId] */
export function countMistakes(topicId) {
  const all = loadMistakes();
  if (!topicId) return all.length;
  return all.filter((item) => item.topic === topicId).length;
}
