import { initializeApp, getApps, getApp, type FirebaseOptions } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type Auth,
  type User,
} from 'firebase/auth';

function readEnv(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

const rawFirebaseConfig = {
  apiKey: readEnv(import.meta.env.VITE_FIREBASE_API_KEY),
  authDomain: readEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN),
  projectId: readEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID),
  storageBucket: readEnv(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: readEnv(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID),
  appId: readEnv(import.meta.env.VITE_FIREBASE_APP_ID),
};

export const firebaseOAuthClientId = readEnv(import.meta.env.VITE_FIREBASE_OAUTH_CLIENT_ID);

export const isFirebaseConfigured = Boolean(
  rawFirebaseConfig.apiKey &&
    rawFirebaseConfig.authDomain &&
    rawFirebaseConfig.projectId &&
    rawFirebaseConfig.storageBucket &&
    rawFirebaseConfig.messagingSenderId &&
    rawFirebaseConfig.appId,
);

let authInstance: Auth | null = null;
let googleProviderInstance: GoogleAuthProvider | null = null;

if (isFirebaseConfigured) {
  try {
    const firebaseConfig: FirebaseOptions = { ...rawFirebaseConfig };
    const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
    authInstance = getAuth(app);
    googleProviderInstance = new GoogleAuthProvider();
  } catch (error) {
    console.warn('Firebase initialization failed; falling back to local storage mode:', error);
    authInstance = null;
    googleProviderInstance = null;
  }
}

export const auth: Auth | null = authInstance;

export async function signInWithGoogle() {
  if (!authInstance || !googleProviderInstance) {
    throw new Error('Cloud sync unavailable: configure Firebase environment variables.');
  }
  return signInWithPopup(authInstance, googleProviderInstance);
}

export async function logOut(): Promise<void> {
  if (!authInstance) return;
  await signOut(authInstance);
}

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  if (!authInstance) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(authInstance, callback);
}

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  if (!authInstance) {
    throw new Error('Cloud sync unavailable: configure Firebase environment variables.');
  }
  await authInstance.authStateReady();
  const user = authInstance.currentUser;
  if (!user) {
    throw new Error('User must be signed in.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
