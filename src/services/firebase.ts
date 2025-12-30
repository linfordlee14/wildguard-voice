import { initializeApp, FirebaseApp } from 'firebase/app';
import { 
  getFirestore, 
  Firestore,
  enableIndexedDbPersistence,
  connectFirestoreEmulator
} from 'firebase/firestore';

// Firebase configuration from environment variables
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

// Initialize Firebase app
let app: FirebaseApp;
let db: Firestore;

/**
 * Initializes Firebase and returns the Firestore instance.
 * Enables offline persistence for field usability.
 */
export function initializeFirebase(): { app: FirebaseApp; db: Firestore } {
  if (!app) {
    app = initializeApp(firebaseConfig);
    db = getFirestore(app);

    // Enable offline persistence for field usability
    enableIndexedDbPersistence(db).catch((err) => {
      if (err.code === 'failed-precondition') {
        // Multiple tabs open, persistence can only be enabled in one tab at a time
        console.warn('Firebase persistence failed: Multiple tabs open');
      } else if (err.code === 'unimplemented') {
        // The current browser doesn't support persistence
        console.warn('Firebase persistence not supported in this browser');
      }
    });

    // Connect to emulator in development if configured
    if (import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true') {
      connectFirestoreEmulator(db, 'localhost', 8080);
    }
  }

  return { app, db };
}

/**
 * Gets the Firestore database instance.
 * Initializes Firebase if not already done.
 */
export function getDb(): Firestore {
  if (!db) {
    initializeFirebase();
  }
  return db;
}

/**
 * Gets the Firebase app instance.
 * Initializes Firebase if not already done.
 */
export function getApp(): FirebaseApp {
  if (!app) {
    initializeFirebase();
  }
  return app;
}

// Collection names as constants
export const COLLECTIONS = {
  SIGHTINGS: 'sightings',
  THREATS: 'threats',
  ANALYTICS: 'analytics'
} as const;

export { app, db };
