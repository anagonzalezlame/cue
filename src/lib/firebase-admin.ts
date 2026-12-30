import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';

const projectId = (
  process.env['FIREBASE_PROJECT_ID'] ??
  process.env['VITE_FIREBASE_PROJECT_ID'] ??
  ''
).trim();

let adminAuthInstance: Auth | null = null;

if (projectId) {
  try {
    const adminApp = getApps().length ? getApp() : initializeApp({ projectId });
    adminAuthInstance = getAuth(adminApp);
  } catch (error) {
    console.warn('Firebase Admin initialization skipped:', error);
    adminAuthInstance = null;
  }
}

export const adminAuth: Auth | null = adminAuthInstance;
export const isAdminAuthConfigured = Boolean(adminAuthInstance);
