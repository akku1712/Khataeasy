/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { getFirestore, Firestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../../../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export interface FirebaseConnectionStatus {
  isConfigured: boolean;
  projectId: string;
  databaseId: string;
  status: 'untested' | 'connected' | 'offline' | 'permission-error' | 'error';
  lastCheckedAt?: string;
  errorMessage?: string;
}

const isConfigValid =
  Boolean(firebaseConfig?.projectId) &&
  Boolean(firebaseConfig?.apiKey) &&
  firebaseConfig.projectId !== 'remixed-project-id';

let app: FirebaseApp;
if (getApps().length === 0) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApps()[0];
}

export const firebaseApp = app;
export const auth: Auth = getAuth(app);
export const db: Firestore = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const firebaseMetadata = {
  projectId: firebaseConfig.projectId,
  databaseId: firebaseConfig.firestoreDatabaseId,
  authDomain: firebaseConfig.authDomain,
  storageBucket: firebaseConfig.storageBucket,
};

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map(provider => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let cachedConnectionStatus: FirebaseConnectionStatus = {
  isConfigured: isConfigValid,
  projectId: firebaseConfig?.projectId || '',
  databaseId: firebaseConfig?.firestoreDatabaseId || '(default)',
  status: 'untested',
};

export function getConnectionStatus(): FirebaseConnectionStatus {
  return cachedConnectionStatus;
}

/**
 * Verifies real live Firestore server connectivity on app boot.
 * Uses getDocFromServer against a public read-allowed announcement doc or test path.
 */
export async function testFirestoreConnection(): Promise<FirebaseConnectionStatus> {
  if (!isConfigValid) {
    cachedConnectionStatus = {
      ...cachedConnectionStatus,
      status: 'error',
      lastCheckedAt: new Date().toISOString(),
      errorMessage: 'Firebase configuration missing or invalid.',
    };
    return cachedConnectionStatus;
  }

  try {
    await getDocFromServer(doc(db, 'platform_announcements', 'connection_check'));
    cachedConnectionStatus = {
      isConfigured: true,
      projectId: firebaseConfig.projectId,
      databaseId: firebaseConfig.firestoreDatabaseId,
      status: 'connected',
      lastCheckedAt: new Date().toISOString(),
    };
    return cachedConnectionStatus;
  } catch (error: any) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline') || msg.includes('Failed to fetch') || msg.includes('unavailable')) {
      cachedConnectionStatus = {
        isConfigured: true,
        projectId: firebaseConfig.projectId,
        databaseId: firebaseConfig.firestoreDatabaseId,
        status: 'offline',
        lastCheckedAt: new Date().toISOString(),
        errorMessage: 'Client is offline or Firestore unreachable.',
      };
    } else if (msg.includes('Missing or insufficient permissions') || msg.includes('permission-denied')) {
      // Server responded with security rules rejection (network & Firestore project ARE reachable)
      cachedConnectionStatus = {
        isConfigured: true,
        projectId: firebaseConfig.projectId,
        databaseId: firebaseConfig.firestoreDatabaseId,
        status: 'permission-error',
        lastCheckedAt: new Date().toISOString(),
        errorMessage: msg,
      };
    } else {
      cachedConnectionStatus = {
        isConfigured: true,
        projectId: firebaseConfig.projectId,
        databaseId: firebaseConfig.firestoreDatabaseId,
        status: 'error',
        lastCheckedAt: new Date().toISOString(),
        errorMessage: msg,
      };
    }
    return cachedConnectionStatus;
  }
}
