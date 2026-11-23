/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { apiRequest, isBackendConfigured } from '../api/cloudflareClient';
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
  updatedAt?: string;
}

const CLOUD_CACHE_KEY = 'khata_cloud_catalogue_packages_v1';

/**
 * Fetches Master Catalogue categories from Cloudflare D1 API if configured,
 * preserving full offline fallback to bundled Master Catalogue without overwriting custom shop prices.
 */
export async function fetchCloudCataloguePackage(categoryId: string): Promise<CloudCataloguePackage | null> {
  if (!isBackendConfigured()) {
    const cat = MASTER_CATEGORIES.find(c => c.id === categoryId);
    if (!cat) return null;
    const items = MASTER_CATALOGUE_ITEMS.filter(i => i.categoryId === categoryId);
    return {
      categoryId: cat.id,
      name: cat.name,
      hindiName: cat.hindiName,
      description: cat.description,
      iconName: cat.iconName,
      version: 1,
      itemsCount: items.length,
      packageSizeKb: cat.packageSizeKb,
      items,
    };
  }

  try {
    const res = await apiRequest<{ categories: any[]; items: any[] }>('/api/catalogue');
    const cat = res.categories?.find(c => c.id === categoryId);
    if (!cat) return null;
    const items: MasterCatalogueItem[] = (res.items || [])
      .filter((i: any) => i.category_id === categoryId)
      .map((i: any) => ({
        id: i.id,
        categoryId: i.category_id,
        categoryName: cat.name,
        subcategoryId: i.subcategory_id || 'general',
        subcategoryName: i.subcategory_name || 'General',
        name: i.name,
        itemType: i.item_type === 'SERVICE' ? 'SERVICE' : 'PRODUCT',
        defaultUnit: i.default_unit || 'pcs',
        referencePricePaise: i.reference_price_paise || 0,
        brand: i.brand || undefined,
        isTrackedByDefault: Boolean(i.is_tracked_by_default),
        searchKeywords: [String(i.name || '').toLowerCase()],
      }));
    const pkg: CloudCataloguePackage = {
      categoryId: cat.id,
      name: cat.name,
      hindiName: cat.hindi_name || '',
      description: cat.description || '',
      iconName: cat.icon_name || 'Package',
      version: cat.version || 1,
      itemsCount: items.length,
      packageSizeKb: cat.package_size_kb || 12,
      items,
      updatedAt: cat.updated_at,
    };
    cacheCloudPackage(pkg);
    return pkg;
  } catch {
    return null;
  }
}

function cacheCloudPackage(pkg: CloudCataloguePackage): void {
  try {
    const raw = localStorage.getItem(CLOUD_CACHE_KEY);
    const cache: Record<string, CloudCataloguePackage> = raw ? JSON.parse(raw) : {};
    cache[pkg.categoryId] = pkg;
    localStorage.setItem(CLOUD_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage quota errors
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
