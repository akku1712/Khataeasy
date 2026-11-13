/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Boxes,
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  AlertTriangle,
  History,
  Search,
  Filter,
  X,
  BookOpen,
  HardDriveDownload,
  Wrench,
  SlidersHorizontal,
  Edit3,
  Check
} from 'lucide-react';
import { Product, StockMovement, UserProfile, Shop } from '../../types';
import { formatCurrency, paiseToRupees, rupeesToPaise } from '../../utils/money';
import { getTranslation } from '../../i18n/translations';

interface InventoryViewProps {
  user: UserProfile;
  shop: Shop;
  products: Product[];
  stockMovements: StockMovement[];
  onAddProduct: () => void;
  onStockInOut: (product: Product, type: 'IN' | 'OUT') => void;
  onManualAdjustStock?: (product: Product) => void;
  onUpdateProduct?: (productId: string, updates: Partial<Product>) => void;
  onOpenMasterCatalogue?: () => void;
  onOpenDownloadCatalogue?: () => void;
  onOpenPlans: () => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  user,
  shop,
  products,
  stockMovements,
  onAddProduct,
  onStockInOut,
  onManualAdjustStock,
  onUpdateProduct,
  onOpenMasterCatalogue,
  onOpenDownloadCatalogue,
  onOpenPlans,
}) => {
  const t = getTranslation(user.language);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterLowStock, setFilterLowStock] = useState(false);
  const [filterType, setFilterType] = useState<'ALL' | 'PRODUCT' | 'SERVICE'>('ALL');
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  // Quick price editor state
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [editingPriceValue, setEditingPriceValue] = useState('');

  const isTrackedProduct = (p: Product) => p.itemType !== 'SERVICE' && p.isStockTracked !== false;

  const lowStockProducts = products.filter(
    p => p.isActive !== false && isTrackedProduct(p) && p.availableQuantity <= p.lowStockThreshold
  );

  const filtered = products.filter(p => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.category && p.category.toLowerCase().includes(searchTerm.toLowerCase()));
    if (!matchesSearch) return false;
    if (filterType === 'SERVICE' && p.itemType !== 'SERVICE') return false;
    if (filterType === 'PRODUCT' && p.itemType === 'SERVICE') return false;
    if (filterLowStock) {
      return p.isActive !== false && isTrackedProduct(p) && p.availableQuantity <= p.lowStockThreshold;
    }
    return true;
  });

  const totalInventoryValuePaise = products
    .filter(p => isTrackedProduct(p))
    .reduce((sum, p) => sum + p.purchasePricePaise * p.availableQuantity, 0);

  const handleSavePrice = (prod: Product) => {
    const val = parseFloat(editingPriceValue);
    if (!isNaN(val) && val >= 0 && onUpdateProduct) {
      onUpdateProduct(prod.id, { sellingPricePaise: rupeesToPaise(val) });
    }
    setEditingPriceId(null);
  };

  return (
    <div className="space-y-4 max-w-5xl mx-auto pb-12">
      {/* Top Header Card */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">{t.myCatalogue} &amp; {t.inventoryTitle}</h1>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Stock Asset Value:{' '}
              <span className="font-extrabold text-slate-900 tabular-nums">
                {formatCurrency(totalInventoryValuePaise)}
              </span>{' '}
              · {products.length} items
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenDownloadCatalogue && (
              <button
                onClick={onOpenDownloadCatalogue}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50/70 text-xs font-bold text-indigo-800 hover:bg-indigo-100 transition-colors"
              >
                <HardDriveDownload className="w-4 h-4" />
                <span>{t.downloadCategories}</span>
              </button>
            )}

            {onOpenMasterCatalogue && (
              <button
                onClick={onOpenMasterCatalogue}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-purple-200 bg-purple-50 text-xs font-bold text-purple-800 hover:bg-purple-100 transition-colors"
              >
                <BookOpen className="w-4 h-4" />
                <span>{t.masterCatalogue}</span>
              </button>
            )}

            <button
              onClick={() => setShowHistoryModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <History className="w-4 h-4 text-slate-500" />
              <span>History</span>
            </button>

            <button
              onClick={onAddProduct}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-xs shadow-xs transition-all shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addProduct}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Low stock warning banner if any */}
      {lowStockProducts.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{lowStockProducts.length} tracked items are running low on reference stock!</span>
          </div>
          <button
            onClick={() => setFilterLowStock(!filterLowStock)}
            className="font-bold underline text-amber-900 hover:text-black shrink-0"
          >
            {filterLowStock ? t.all : `Filter (${lowStockProducts.length})`}
          </button>
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Search items, services, category or SKU..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200/90 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {(['ALL', 'PRODUCT', 'SERVICE'] as const).map(ft => (
            <button
              key={ft}
              onClick={() => setFilterType(ft)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                filterType === ft
                  ? 'bg-purple-600 text-white border-purple-600'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {ft === 'ALL' ? t.all : ft === 'SERVICE' ? t.serviceLabel : 'Products'}
            </button>
          ))}

          <button
            onClick={() => setFilterLowStock(!filterLowStock)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors shrink-0 flex items-center gap-1 ${
              filterLowStock
                ? 'bg-amber-600 text-white border-amber-600'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>{lowStockProducts.length}</span>
          </button>
        </div>
      </div>

      {/* Product / Service List */}
      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="p-10 rounded-3xl bg-white border border-slate-200/80 text-center">
            <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mx-auto mb-3">
              <Boxes className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">No items found in {t.myCatalogue}</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Adopt ready-made items from Master Catalogue or add your own products and services.
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              {onOpenMasterCatalogue && (
                <button
                  onClick={onOpenMasterCatalogue}
                  className="px-4 py-2 rounded-xl bg-purple-100 text-purple-800 text-xs font-bold hover:bg-purple-200 transition-colors"
                >
                  {t.masterCatalogue}
                </button>
              )}
              <button
                onClick={onAddProduct}
                className="px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-bold shadow-xs hover:bg-purple-700 transition-colors"
              >
                {t.addProduct}
              </button>
            </div>
          </div>
        ) : (
          filtered.map(prod => {
            const isService = prod.itemType === 'SERVICE';
            const tracked = isTrackedProduct(prod);
            const isLow = tracked && prod.availableQuantity <= prod.lowStockThreshold;
            const isEditingPrice = editingPriceId === prod.id;

            return (
              <div
                key={prod.id}
                className={`p-4 rounded-2xl bg-white border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs ${
                  prod.isActive === false ? 'opacity-55' : ''
                } ${isLow ? 'border-amber-300 bg-amber-50/15' : 'border-slate-200/80'}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-sm shrink-0 border ${
                      isService
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                        : isLow
                        ? 'bg-amber-100 text-amber-800 border-amber-200'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {isService ? (
                      <Wrench className="w-5 h-5 stroke-[2.2]" />
                    ) : (
                      <Boxes className="w-5 h-5 stroke-[2.2]" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="font-bold text-sm text-slate-900 truncate">
                        {prod.name}
                      </h3>
                      {isService && (
                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-sm bg-indigo-100 text-indigo-800">
                          {t.serviceLabel}
                        </span>
                      )}
                      {!isService && !tracked && (
                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-sm bg-slate-100 text-slate-600">
                          {t.untrackedLabel}
                        </span>
                      )}
                      {isLow && (
                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-sm bg-amber-100 text-amber-800">
                          Low Stock
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 flex-wrap">
                      {prod.category && (
                        <span className="text-[11px] font-medium text-purple-700">{prod.category}</span>
                      )}
                      <span className="font-mono text-[11px] text-slate-400">{prod.sku}</span>
                      <span aria-hidden="true">·</span>

                      {isEditingPrice ? (
                        <span className="inline-flex items-center gap-1">
                          ₹
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={editingPriceValue}
                            onChange={e => setEditingPriceValue(e.target.value)}
                            className="w-16 px-1.5 py-0.5 text-xs font-bold border border-purple-400 rounded-md"
                            autoFocus
                          />
                          <button
                            onClick={() => handleSavePrice(prod)}
                            className="p-0.5 rounded bg-emerald-600 text-white"
                            title={t.save}
                          >
                            <Check className="w-3 h-3" />
                          </button>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                          {isService ? 'Charge' : 'Sell'}: {formatCurrency(prod.sellingPricePaise)} / {prod.unit}
                          {onUpdateProduct && (
                            <button
                              onClick={() => {
                                setEditingPriceId(prod.id);
                                setEditingPriceValue(String(paiseToRupees(prod.sellingPricePaise)));
                              }}
                              className="p-0.5 text-slate-400 hover:text-purple-600"
                              title="Edit price"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Controls */}
                <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                  {isService ? (
                    <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-xl">
                      No Stock Tracking Needed
                    </span>
                  ) : !tracked ? (
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-500">Reference stock off</span>
                      {onUpdateProduct && (
                        <button
                          onClick={() => onUpdateProduct(prod.id, { isStockTracked: true })}
                          className="px-2.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-800 text-xs font-bold"
                        >
                          Track Stock
                        </button>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="text-left sm:text-right">
                        <div className="text-base font-extrabold text-slate-900 tabular-nums">
                          {prod.availableQuantity}{' '}
                          <span className="text-xs font-medium text-slate-500">{prod.unit}</span>
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Alert &le; {prod.lowStockThreshold} {prod.unit}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {onManualAdjustStock && (
                          <button
                            onClick={() => onManualAdjustStock(prod)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-800 text-xs font-bold transition-colors"
                            title={t.adjustStock}
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            <span>+/-/=</span>
                          </button>
                        )}

                        <button
                          onClick={() => onStockInOut(prod, 'IN')}
                          className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition-colors"
                          title="Stock In (+)"
                        >
                          <ArrowDownLeft className="w-3.5 h-3.5 stroke-[2.5]" />
                          <span>In</span>
                        </button>

                        <button
                          onClick={() => onStockInOut(prod, 'OUT')}
                          className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold transition-colors"
                          title="Stock Out (-)"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.5]" />
                          <span>Out</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Stock Movement Audit Log Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-100 flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-purple-600" />
                <h3 className="text-base font-bold text-slate-900">Stock Movement Audit Log</h3>
              </div>
              <button
                onClick={() => setShowHistoryModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto my-3 divide-y divide-slate-100">
              {stockMovements.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No stock movements recorded yet.
                </div>
              ) : (
                stockMovements.map(m => (
                  <div key={m.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-bold text-slate-800">{m.productName}</div>
                      <div className="text-[11px] text-slate-500">
                        {m.createdAt.slice(0, 10)} {m.reason ? `· ${m.reason}` : ''}
                      </div>
                    </div>
                    <div className="text-right">
                      <span
                        className={`font-bold ${
                          m.quantityChange >= 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {m.quantityChange >= 0 ? `+${m.quantityChange}` : m.quantityChange}
                      </span>
                      <div className="text-[10px] text-slate-400">Bal: {m.quantityAfter}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
