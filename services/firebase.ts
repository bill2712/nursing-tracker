/// <reference types="vite/client" />
import { initializeApp } from "firebase/app";
import {
  Firestore,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager
} from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { isWebKit } from "./browser";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Keep a local IndexedDB copy of the data so the app opens instantly with the
// last known logs and keeps working on a weak connection.
let db: Firestore;
try {
  db = initializeFirestore(app, {
    // Since version 26.4, Safari's engine can hold back streamed data for 30
    // seconds, so the app sat on "loading" and missed the other phone's logs.
    // Long polling ends each answer instead, which Safari passes on at once.
    // https://github.com/firebase/firebase-js-sdk/issues/9789
    ...(isWebKit(navigator.userAgent) ? { experimentalForceLongPolling: true } : {}),
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
  });
} catch {
  db = getFirestore(app);
}

const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export { db, auth, googleProvider };
