/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { apiRequest, isBackendConfigured } from '../api/cloudflareClient';
import { authService } from '../auth/authService';
import { dbEngine } from '../db/sqlite';
import { UserProfile } from '../../types';

export interface SyncEngineStatus {
  isSyncing: boolean;
  pendingCount: number;
  lastSyncTime?: string;
  lastError?: string;
  mode:
    | 'local_only_guest'
    | 'local_only_free'
    | 'preview_local'
    | 'cloud_synced'
    | 'offline'
    | 'session_superseded'
    | 'error';
}

class IncrementalSyncEngine {
  private static instance: IncrementalSyncEngine;
  private isProcessing = false;
  private lastSyncTimestamp: string | null = null;
  private lastError: string | null = null;

  private constructor() {}

  public static getInstance(): IncrementalSyncEngine {
    if (!IncrementalSyncEngine.instance) {
      IncrementalSyncEngine.instance = new IncrementalSyncEngine();
    }
    return IncrementalSyncEngine.instance;
  }

  /**
   * Process Local SQLite Outbox Queue incrementally against Cloudflare Workers + D1.
   * Free tier, Guest users, and AI Studio Preview Mode stay strictly local-first.
   */
  public async processQueue(user: UserProfile): Promise<SyncEngineStatus> {
    const queue = dbEngine.getPendingSyncOperations();

    if (!isBackendConfigured()) {
      return {
        isSyncing: false,
        pendingCount: queue.length,
        lastSyncTime: this.lastSyncTimestamp || undefined,
        mode: 'preview_local',
        lastError: 'Frontend Preview Mode: Changes are saved locally in your browser.',
      };
    }

    if (user.isGuest || !authService.isAuthenticated()) {
      return {
        isSyncing: false,
        pendingCount: queue.length,
        lastSyncTime: this.lastSyncTimestamp || undefined,
        mode: 'local_only_guest',
        lastError: 'Guest mode stores data locally on this device only.',
      };
    }

    if (user.plan === 'free') {
      return {
        isSyncing: false,
        pendingCount: queue.length,
        lastSyncTime: this.lastSyncTimestamp || undefined,
        mode: 'local_only_free',
        lastError: 'Free plan keeps your financial ledgers 100% private and local on your device.',
      };
    }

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

    if (!navigator.onLine) {
      return {
        isSyncing: false,
        pendingCount: queue.length,
        lastSyncTime: this.lastSyncTimestamp || undefined,
        mode: 'offline',
        lastError: 'Device is offline. Changes remain safely queued locally.',
      };
    }

    if (queue.length === 0) {
      return {
        isSyncing: false,
        pendingCount: 0,
        lastSyncTime: this.lastSyncTimestamp || undefined,
        mode: 'cloud_synced',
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
    const token = authService.getAuthToken();

    try {
      const eligible = queue.filter(op => {
        const id = String(op.data?.id || '');
        const shopId = String(op.data?.shopId || '');
        if (id.startsWith('demo_') || shopId.startsWith('demo_')) {
          dbEngine.removeSyncOperation(op.id);
          return false;
        }
        return true;
      });

      if (eligible.length > 0) {
        const res = await apiRequest<{ appliedIds: string[]; skippedDuplicates: string[] }>('/api/sync/push', {
          method: 'POST',
          token,
          body: { operations: eligible.slice(0, 100) },
        });

        const handled = new Set([...(res.appliedIds || []), ...(res.skippedDuplicates || [])]);
        for (const op of eligible.slice(0, 100)) {
          if (handled.has(op.id)) {
            dbEngine.removeSyncOperation(op.id);
          }
        }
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
    if (!isBackendConfigured()) {
      return {
        isSyncing: false,
        pendingCount,
        lastSyncTime: this.lastSyncTimestamp || undefined,
        mode: 'preview_local',
      };
    }
    if (!navigator.onLine) {
      return {
        isSyncing: false,
        pendingCount,
        lastSyncTime: this.lastSyncTimestamp || undefined,
        mode: 'offline',
      };
    }
    if (!user || user.isGuest || !authService.isAuthenticated()) {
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
