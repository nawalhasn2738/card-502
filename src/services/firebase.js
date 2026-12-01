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
    const environmentNames = {
      apiKey: 'EXPO_PUBLIC_FIREBASE_API_KEY',
      authDomain: 'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
      projectId: 'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
      storageBucket: 'EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET',
      messagingSenderId: 'EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
      appId: 'EXPO_PUBLIC_FIREBASE_APP_ID',
    };
    throw new Error(
      `Missing Firebase configuration: ${missingFields.map((field) => environmentNames[field]).join(', ')}. ` +
      'Copy .env.example to .env, fill in your Firebase Web app values, then fully reload the app.',
    );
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
