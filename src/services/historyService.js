import {
  addDoc,
  collection,
  getDocsFromServer,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';

import { db, initializationError } from './firebase';

function errorMessage(error, fallback) {
  return typeof error?.message === 'string' && error.message.trim() ? error.message : fallback;
}

function requireDatabase() {
  if (initializationError || db === null) {
    throw new Error(errorMessage(initializationError, 'Firebase is unavailable. Check the Firebase configuration.'));
  }
}

function finishedAtDate(value) {
  try {
    const date = value instanceof Timestamp ? value.toDate()
      : value instanceof Date ? new Date(value.getTime()) : null;
    return date && Number.isFinite(date.getTime()) ? date : null;
  } catch {
    return null;
  }
}

export async function saveGame(record) {
  try {
    if (!record || typeof record !== 'object' || Array.isArray(record) ||
        Object.getPrototypeOf(record) !== Object.prototype) {
      throw new Error('A game record object is required.');
    }
    requireDatabase();
    const document = await addDoc(collection(db, 'games'), {
      ...record,
      finishedAt: serverTimestamp(),
    });
    return { success: true, id: document.id };
  } catch (error) {
    return { success: false, error: errorMessage(error, 'Unable to save game history.') };
  }
}

export async function fetchGames(limitCount = 50) {
  try {
    if (!Number.isSafeInteger(limitCount) || limitCount < 1) {
      throw new Error('History limit must be a positive integer.');
    }
    requireDatabase();
    const gamesQuery = query(
      collection(db, 'games'),
      orderBy('finishedAt', 'desc'),
      limit(limitCount),
    );
    const snapshot = await getDocsFromServer(gamesQuery);
    const games = snapshot.docs.map((document) => {
      const data = document.data();
      return {
        ...data,
        id: document.id,
        // Missing, pending or malformed timestamps remain explicit null values.
        finishedAt: finishedAtDate(data.finishedAt),
      };
    });
    return { success: true, games };
  } catch (error) {
    return { success: false, error: errorMessage(error, 'Unable to fetch game history.'), games: [] };
  }
}
