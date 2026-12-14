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

/* FCM delivery. Returns null when Firebase is not configured so callers can
   skip sending without crashing (push is best-effort in this system). */
export function getMessaging(): admin.messaging.Messaging | null {
  try {
    ensureFirebase();
    return admin.messaging();
  } catch {
    return null;
  }
}

export interface MulticastResult {
  successCount: number;
  failureCount: number;
  invalidTokens: string[];
}

export async function sendMulticastChunks(
  tokens: string[],
  message: { title: string; body: string; data?: Record<string, string> },
  chunkSize = 500
): Promise<MulticastResult> {
  const messaging = getMessaging();
  const result: MulticastResult = { successCount: 0, failureCount: 0, invalidTokens: [] };
  if (!messaging || tokens.length === 0) return result;

  for (let i = 0; i < tokens.length; i += chunkSize) {
    const chunk = tokens.slice(i, i + chunkSize);
    try {
      const response = await messaging.sendEachForMulticast(
        {
          tokens: chunk,
          notification: { title: message.title, body: message.body },
          data: message.data ?? {}
        },
        false
      );
      result.successCount += response.successCount;
      result.failureCount += response.failureCount;
      response.responses.forEach((r, idx) => {
        if (!r.success && r.error) {
          const code = (r.error as { code?: string }).code ?? '';
          if (code === 'messaging/invalid-registration-token' || code === 'messaging/registration-token-not-registered') {
            result.invalidTokens.push(chunk[idx]);
          }
        }
      });
    } catch (err) {
      result.failureCount += chunk.length;
    }
  }
  return result;
}
