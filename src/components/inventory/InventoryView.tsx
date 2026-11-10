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
  Sparkles,
  Search,
  Filter,
  X
} from 'lucide-react';
import { Product, StockMovement, UserProfile, Shop } from '../../types';
import { formatCurrency, paiseToRupees } from '../../utils/money';
import { getTranslation } from '../../i18n/translations';

interface InventoryViewProps {
  user: UserProfile;
  shop: Shop;
  products: Product[];
  stockMovements: StockMovement[];
  onAddProduct: () => void;
  onStockInOut: (product: Product, type: 'IN' | 'OUT') => void;
  onOpenPlans: () => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  user,
  shop,
  products,
  stockMovements,
  onAddProduct,
  onStockInOut,
  onOpenPlans,
}) => {
  const t = getTranslation(user.language);
  const isPremium = user.plan !== 'free';

  const [searchTerm, setSearchTerm] = useState('');
  const [filterLowStock, setFilterLowStock] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  const lowStockProducts = products.filter(p => p.availableQuantity <= p.lowStockThreshold);

  const filtered = products.filter(p => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchTerm.toLowerCase());
    if (!matchesSearch) return false;
    if (filterLowStock) return p.availableQuantity <= p.lowStockThreshold;
    return true;
  });

  const totalInventoryValuePaise = products.reduce(
    (sum, p) => sum + p.purchasePricePaise * p.availableQuantity,
    0
  );

  return (
    <div className="space-y-4 max-w-5xl mx-auto pb-12">
      {/* Top Header Card */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">{t.inventoryTitle}</h1>
            <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-sm bg-purple-100 text-purple-800">
              PREMIUM
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Total Inventory Asset Value:{' '}
            <span className="font-extrabold text-slate-900 tabular-nums">
              {formatCurrency(totalInventoryValuePaise)}
            </span>{' '}
            · {products.length} products
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowHistoryModal(true)}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <History className="w-4 h-4 text-slate-500" />
            <span>Audit Movements</span>
          </button>

          <button
            onClick={onAddProduct}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-xs shadow-xs transition-all shrink-0 min-h-[42px]"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addProduct}</span>
          </button>
        </div>
      </div>

      {/* Low stock warning banner if any */}
      {lowStockProducts.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{lowStockProducts.length} items are running below safe stock levels!</span>
          </div>
          <button
            onClick={() => setFilterLowStock(!filterLowStock)}
            className="font-bold underline text-amber-900 hover:text-black shrink-0"
          >
            {filterLowStock ? 'Show All Products' : 'Filter Low Stock'}
          </button>
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Search items by name or SKU / barcode..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200/90 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
          />
        </div>

        <button
          onClick={() => setFilterLowStock(!filterLowStock)}
          className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-colors shrink-0 flex items-center gap-1.5 ${
            filterLowStock
              ? 'bg-amber-600 text-white border-amber-600'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
          <span>Low Stock ({lowStockProducts.length})</span>
        </button>
      </div>

      {/* Product List */}
      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="p-10 rounded-3xl bg-white border border-slate-200/80 text-center">
            <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mx-auto mb-3">
              <Boxes className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">No products found</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Add products with SKU, purchase rate, sale price, and stock levels.
            </p>
            <button
              onClick={onAddProduct}
              className="mt-4 px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-bold shadow-xs hover:bg-purple-700 transition-colors"
            >
              {t.addProduct}
            </button>
          </div>
        ) : (
          filtered.map(prod => {
            const isLow = prod.availableQuantity <= prod.lowStockThreshold;
            return (
              <div
                key={prod.id}
                className={`p-4 rounded-2xl bg-white border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs ${
                  isLow ? 'border-amber-300 bg-amber-50/15' : 'border-slate-200/80'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-sm shrink-0 border ${
                      isLow
                        ? 'bg-amber-100 text-amber-800 border-amber-200'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    <Boxes className="w-5 h-5 stroke-[2.2]" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-sm text-slate-900 truncate">
                        {prod.name}
                      </h3>
                      {isLow && (
                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-sm bg-amber-100 text-amber-800">
                          Low Stock
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                      <span className="font-mono text-[11px] text-slate-400">{prod.sku}</span>
                      <span aria-hidden="true">·</span>
                      <span>Buy: {formatCurrency(prod.purchasePricePaise)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-slate-700">
                        Sell: {formatCurrency(prod.sellingPricePaise)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                  <div className="text-left sm:text-right">
                    <div className="text-base font-extrabold text-slate-900 tabular-nums">
                      {prod.availableQuantity}{' '}
                      <span className="text-xs font-medium text-slate-500">{prod.unit}</span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Alert at &le; {prod.lowStockThreshold} {prod.unit}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onStockInOut(prod, 'IN')}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition-colors"
                      title="Stock In (+)"
                    >
                      <ArrowDownLeft className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>In</span>
                    </button>

                    <button
                      onClick={() => onStockInOut(prod, 'OUT')}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold transition-colors"
                      title="Stock Out (-)"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Out</span>
                    </button>
                  </div>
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
                          m.quantityChange > 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {m.quantityChange > 0 ? `+${m.quantityChange}` : m.quantityChange}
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
