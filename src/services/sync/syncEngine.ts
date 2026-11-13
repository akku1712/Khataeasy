/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { doc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase/config';
import { authService } from '../auth/authService';
import { dbEngine } from '../db/sqlite';
import { SyncOperation, UserProfile } from '../../types';

export interface SyncEngineStatus {
  isSyncing: boolean;
  pendingCount: number;
  lastSyncTime?: string;
  lastError?: string;
  mode: 'local_only_guest' | 'local_only_free' | 'cloud_synced' | 'offline' | 'session_superseded' | 'error';
}

const ENTITY_COLLECTION_MAP: Record<SyncOperation['entity'], string> = {
  customer: 'customers',
  customerTransaction: 'customerTransactions',
  supplier: 'suppliers',
  supplierTransaction: 'supplierTransactions',
  product: 'products',
  bill: 'bills',
  cashbook: 'cashbookEntries',
  shopExpense: 'shopExpenses',
  personalTx: 'personalTransactions',
  billReminder: 'billReminders',
  shoppingList: 'shoppingLists',
  savingsGoal: 'savingsGoals',
  borrowedLent: 'borrowedLentRecords',
};

const PERSONAL_ENTITIES = new Set<SyncOperation['entity']>([
  'personalTx',
  'billReminder',
  'shoppingList',
  'savingsGoal',
  'borrowedLent',
]);

class IncrementalSyncEngine {
  private static instance: IncrementalSyncEngine;
  private isProcessing = false;
  private lastSyncTimestamp: string | null = null;
  private lastError: string | null = null;
  private syncedShopIds = new Set<string>();

  private constructor() {}

  public static getInstance(): IncrementalSyncEngine {
    if (!IncrementalSyncEngine.instance) {
      IncrementalSyncEngine.instance = new IncrementalSyncEngine();
    }
    return IncrementalSyncEngine.instance;
  }

  private async ensureShopSynced(shopId: string, uid: string): Promise<void> {
    if (this.syncedShopIds.has(shopId) || shopId.startsWith('demo_')) return;
    try {
      const shopsRaw = localStorage.getItem('khata_shops');
      const shops: any[] = shopsRaw ? JSON.parse(shopsRaw) : [];
      const found = shops.find(s => s.id === shopId);
      const shopDoc = {
        id: shopId,
        name: (found?.name || 'My Shop').slice(0, 100),
        ownerId: uid,
        category: (found?.category || 'Kirana / General Store').slice(0, 80),
        phoneNumber: (found?.phoneNumber || '').slice(0, 20),
        address: (found?.address || '').slice(0, 200),
        isGstEnabled: Boolean(found?.isGstEnabled),
        currency: 'INR',
        createdAt: found?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, 'shops', shopId), shopDoc, { merge: true });
      this.syncedShopIds.add(shopId);
    } catch {
      // ignore; child rule will reject cleanly if shop creation failed
    }
  }

  /**
   * Process Sync Queue Incrementally against Cloud Firestore.
   * Free tier & Guest users NEVER upload financial ledgers to cloud (strictly local-first).
   * Only authenticated active paid users sync ledgers to Firestore.
   */
  public async processQueue(user: UserProfile): Promise<SyncEngineStatus> {
    const queue = dbEngine.getPendingSyncOperations();

    // 1. Guard: Guest / Unauthenticated stays local-only
    if (user.isGuest || !auth.currentUser) {
      return {
        isSyncing: false,
        pendingCount: queue.length,
        lastSyncTime: this.lastSyncTimestamp || undefined,
        mode: 'local_only_guest',
        lastError: 'Guest mode stores data locally on this device only.',
      };
    }

    // 2. Guard: Free Tier is strictly local-only for ledger records
    if (user.plan === 'free') {
      return {
        isSyncing: false,
        pendingCount: queue.length,
        lastSyncTime: this.lastSyncTimestamp || undefined,
        mode: 'local_only_free',
        lastError: 'Free plan keeps your financial ledgers 100% private and local on your device.',
      };
    }

    // 3. Guard: Single Active Device Policy
    const sessionCheck = authService.checkSessionValidity();
    if (!sessionCheck.isValid) {
      return {
        isSyncing: false,
        pendingCount: queue.length,
        lastSyncTime: this.lastSyncTimestamp || undefined,
        mode: 'session_superseded',
        lastError: sessionCheck.reason,
      };
    }

    // 4. Guard: Network connectivity
    if (!navigator.onLine) {
      return {
        isSyncing: false,
        pendingCount: queue.length,
        lastSyncTime: this.lastSyncTimestamp || undefined,
        mode: 'offline',
        lastError: 'Device is offline. Changes remain safely queued in SQLite.',
      };
    }

    if (this.isProcessing) {
      return {
        isSyncing: true,
        pendingCount: queue.length,
        lastSyncTime: this.lastSyncTimestamp || undefined,
        mode: 'cloud_synced',
      };
    }

    this.isProcessing = true;
    this.lastError = null;
    const uid = auth.currentUser.uid;

    try {
      for (const op of queue) {
        const colName = ENTITY_COLLECTION_MAP[op.entity];
        const docId = op.data?.id;
        if (!colName || !docId) {
          dbEngine.removeSyncOperation(op.id);
          continue;
        }

        // Skip syncing temporary guest demo records
        if (String(docId).startsWith('demo_') || String(op.data?.shopId || '').startsWith('demo_')) {
          dbEngine.removeSyncOperation(op.id);
          continue;
        }

        const path = `${colName}/${docId}`;
        const docRef = doc(db, colName, String(docId));

        if (!PERSONAL_ENTITIES.has(op.entity) && op.action !== 'delete' && op.data?.shopId) {
          await this.ensureShopSynced(String(op.data.shopId), uid);
        }

        if (op.action === 'delete') {
          try {
            await deleteDoc(docRef);
          } catch (error) {
            handleFirestoreError(error, OperationType.DELETE, path);
          }
        } else {
          const payload = PERSONAL_ENTITIES.has(op.entity)
            ? {
                ...op.data,
                userId: uid,
                syncedAt: serverTimestamp(),
              }
            : {
                ...op.data,
                ownerId: uid,
                createdBy: op.data?.createdBy || uid,
                syncedAt: serverTimestamp(),
              };

          try {
            await setDoc(docRef, payload, { merge: true });
          } catch (error) {
            handleFirestoreError(error, OperationType.WRITE, path);
          }
        }

        dbEngine.removeSyncOperation(op.id);
      }

      this.lastSyncTimestamp = new Date().toISOString();
      return {
        isSyncing: false,
        pendingCount: dbEngine.getPendingSyncOperations().length,
        lastSyncTime: this.lastSyncTimestamp,
        mode: 'cloud_synced',
      };
    } catch (err: any) {
      this.lastError = err?.message || 'Cloud sync interrupted; changes preserved locally.';
      return {
        isSyncing: false,
        pendingCount: dbEngine.getPendingSyncOperations().length,
        lastSyncTime: this.lastSyncTimestamp || undefined,
        lastError: this.lastError || undefined,
        mode: 'error',
      };
    } finally {
      this.isProcessing = false;
    }
  }

  public getStatus(user?: UserProfile): SyncEngineStatus {
    const pendingCount = dbEngine.getPendingSyncOperations().length;
    if (!navigator.onLine) {
      return {
        isSyncing: false,
        pendingCount,
        lastSyncTime: this.lastSyncTimestamp || undefined,
        mode: 'offline',
      };
    }
    if (!user || user.isGuest || !auth.currentUser) {
      return {
        isSyncing: false,
        pendingCount,
        lastSyncTime: this.lastSyncTimestamp || undefined,
        mode: 'local_only_guest',
      };
    }
    if (user.plan === 'free') {
      return {
        isSyncing: false,
        pendingCount,
        lastSyncTime: this.lastSyncTimestamp || undefined,
        mode: 'local_only_free',
      };
    }
    return {
      isSyncing: this.isProcessing,
      pendingCount,
      lastSyncTime: this.lastSyncTimestamp || undefined,
      lastError: this.lastError || undefined,
      mode: this.lastError ? 'error' : 'cloud_synced',
    };
  }
}

export const syncEngine = IncrementalSyncEngine.getInstance();
