import { SCHEMA_VERSION, STORAGE_KEY } from './models.js';

export function loadData(fallback = {}) {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (parsed && parsed.schemaVersion === SCHEMA_VERSION) return parsed;
  } catch (error) {
    console.warn('Travel Companion data could not be read.', error);
  }
  return { ...fallback, schemaVersion: SCHEMA_VERSION };
}

export function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      ...data, schemaVersion: SCHEMA_VERSION, updatedAt: new Date().toISOString()
    }));
    return true;
  } catch (error) {
    console.warn('Travel Companion data could not be saved.', error);
    return false;
  }
}
