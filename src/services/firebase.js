import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

import { firebaseConfig } from './firebaseConfig';

let db = null;
let initializationError = null;

try {
  const requiredFields = [
    'apiKey',
    'authDomain',
    'projectId',
    'storageBucket',
    'messagingSenderId',
    'appId',
  ];
  const missingFields = requiredFields.filter(
    (field) => typeof firebaseConfig?.[field] !== 'string' || !firebaseConfig[field].trim(),
  );

  if (missingFields.length > 0) {
    throw new Error(`Missing Firebase configuration: ${missingFields.join(', ')}`);
  }

  // A named app may exist without the default app used by this service.
  const app = getApps().some((existingApp) => existingApp.name === '[DEFAULT]')
    ? getApp()
    : initializeApp(firebaseConfig);

  db = getFirestore(app);
} catch (error) {
  initializationError = error;
}

// This reports local initialization only, not network access or Firestore permissions.
const isFirebaseInitialized = db !== null;

export { db, initializationError, isFirebaseInitialized };
