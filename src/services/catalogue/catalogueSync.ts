/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { doc, getDocFromServer, setDoc, collection, getDocs, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
import {
  MASTER_CATEGORIES,
  MASTER_CATALOGUE_ITEMS,
  MasterCatalogueCategory,
  MasterCatalogueItem,
} from '../../data/masterCatalogue';

export interface CloudCataloguePackage {
  categoryId: string;
  name: string;
  hindiName: string;
  description: string;
  iconName: string;
  version: number;
  itemsCount: number;
  packageSizeKb: number;
  items: MasterCatalogueItem[];
  updatedAt?: any;
}

const CLOUD_CACHE_KEY = 'khata_cloud_catalogue_packages_v1';

/**
 * Fetches Master Catalogue categories from Firestore `/catalogue_packages` if available,
 * while always preserving offline fallback and NEVER overwriting user-customized shop prices or stock.
 */
export async function fetchCloudCataloguePackage(categoryId: string): Promise<CloudCataloguePackage | null> {
  const path = `catalogue_packages/${categoryId}`;
  try {
    const snap = await getDocFromServer(doc(db, 'catalogue_packages', categoryId));
    if (!snap.exists()) return null;
    const data = snap.data() as CloudCataloguePackage;
    cacheCloudPackage(data);
    return data;
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.GET, path);
    }
    return null;
  }
}

export async function listCloudCatalogueManifest(): Promise<CloudCataloguePackage[]> {
  try {
    const snap = await getDocs(collection(db, 'catalogue_packages'));
    return snap.docs.map(d => d.data() as CloudCataloguePackage);
  } catch {
    return [];
  }
}

/**
 * Admin-only action: Publishes the bundled Master Catalogue (13 categories, 84+ items)
 * into Firestore `/catalogue_packages/{categoryId}` with version metadata.
 */
export async function publishMasterCatalogueToFirestore(actorUid: string): Promise<{
  publishedCount: number;
  totalItems: number;
}> {
  let totalItems = 0;
  for (const cat of MASTER_CATEGORIES) {
    const items = MASTER_CATALOGUE_ITEMS.filter(i => i.categoryId === cat.id);
    totalItems += items.length;
    const payload = {
      categoryId: cat.id,
      name: cat.name,
      hindiName: cat.hindiName,
      description: cat.description,
      iconName: cat.iconName,
      version: 1,
      itemsCount: items.length,
      packageSizeKb: cat.packageSizeKb,
      publishedBy: actorUid,
      items: items.slice(0, 100), // Bounded array
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'catalogue_packages', cat.id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `catalogue_packages/${cat.id}`);
    }
  }
  return {
    publishedCount: MASTER_CATEGORIES.length,
    totalItems,
  };
}

function cacheCloudPackage(pkg: CloudCataloguePackage): void {
  try {
    const raw = localStorage.getItem(CLOUD_CACHE_KEY);
    const cache: Record<string, CloudCataloguePackage> = raw ? JSON.parse(raw) : {};
    cache[pkg.categoryId] = pkg;
    localStorage.setItem(CLOUD_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage quota issue
  }
}

export function getCachedCloudPackages(): Record<string, CloudCataloguePackage> {
  try {
    const raw = localStorage.getItem(CLOUD_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function getEffectiveCategoryItems(categoryId: string): MasterCatalogueItem[] {
  const cached = getCachedCloudPackages()[categoryId];
  if (cached && Array.isArray(cached.items) && cached.items.length > 0) {
    return cached.items;
  }
  return MASTER_CATALOGUE_ITEMS.filter(i => i.categoryId === categoryId);
}

export function getAllEffectiveCategories(): MasterCatalogueCategory[] {
  return MASTER_CATEGORIES;
}
