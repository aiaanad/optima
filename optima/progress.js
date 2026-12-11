const STORAGE_KEY = 'optima_trainer_v3';

export function loadProgress(storage) {
  const progress = { stories: [], training: false, free: 0 };
  try {
    const saved = JSON.parse(storage.getItem(STORAGE_KEY));
    if (!saved || typeof saved !== 'object') return progress;
    if (Array.isArray(saved.stories)) {
      progress.stories = [
        ...new Set(saved.stories.filter((id) => Number.isInteger(id) && id >= 0 && id < 5)),
      ];
    }
    progress.training = saved.training === true;
    if (Number.isSafeInteger(saved.free) && saved.free >= 0) progress.free = saved.free;
  } catch {
    // Повреждённое или недоступное хранилище не мешает начать занятие.
  }
  return progress;
}

export function saveProgress(storage, progress) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function recordCompletion(progress, session) {
  if (session.phase !== 'result') throw new Error('Попытка ещё не завершена');
  if (session.mode === 'training') {
    progress.training = true;
  } else if (session.mode === 'story') {
    if (!progress.stories.includes(session.story)) progress.stories.push(session.story);
  } else {
    progress.free++;
  }
}
