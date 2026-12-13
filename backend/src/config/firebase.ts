import fs from 'fs';
import * as admin from 'firebase-admin';
import { env } from './env';
import { AppError } from '../utils/AppError';

let initialized = false;

function ensureFirebase(): void {
  if (initialized) return;
  if (!env.FIREBASE_SERVICE_ACCOUNT_PATH || !fs.existsSync(env.FIREBASE_SERVICE_ACCOUNT_PATH)) {
    throw new AppError(
      500,
      'firebase_not_configured',
      'FIREBASE_SERVICE_ACCOUNT_PATH is missing or the file does not exist'
    );
  }
  const serviceAccount = JSON.parse(fs.readFileSync(env.FIREBASE_SERVICE_ACCOUNT_PATH, 'utf8'));
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  initialized = true;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<string> {
  ensureFirebase();
  const decoded = await admin.auth().verifyIdToken(idToken, true);
  const phone = decoded.phone_number;
  if (!phone) {
    throw new AppError(401, 'no_phone_in_token', 'Firebase token does not contain a verified phone number');
  }
  return phone;
}
