/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { X, Boxes, Wrench } from 'lucide-react';
import { LanguageCode, Product, CatalogueItemType } from '../../types';
import { getTranslation } from '../../i18n/translations';
import { rupeesToPaise } from '../../utils/money';
import { MASTER_CATEGORIES } from '../../data/masterCatalogue';

interface AddProductModalProps {
  isOpen: boolean;
  language: LanguageCode;
  onClose: () => void;
  onSubmit: (product: Omit<Product, 'id' | 'updatedAt' | 'shopId'>) => void;
}

export const AddProductModal: React.FC<AddProductModalProps> = ({
  isOpen,
  language,
  onClose,
  onSubmit,
}) => {
  const t = getTranslation(language);

  const [itemType, setItemType] = useState<CatalogueItemType>('PRODUCT');
  const [name, setName] = useState('');
  const [category, setCategory] = useState(MASTER_CATEGORIES[0].name);
  const [sku, setSku] = useState('');
  const [unit, setUnit] = useState<Product['unit']>('packet');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [isStockTracked, setIsStockTracked] = useState(true);
  const [quantity, setQuantity] = useState('10');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleTypeChange = (type: CatalogueItemType) => {
    setItemType(type);
    if (type === 'SERVICE') {
      setIsStockTracked(false);
      setUnit('service');
    } else {
      setIsStockTracked(true);
      if (unit === 'service' || unit === 'job' || unit === 'visit') {
        setUnit('pcs');
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter an item or service name');
      return;
    }

    const pPricePaise = rupeesToPaise(purchasePrice || '0');
    const sPricePaise = rupeesToPaise(sellingPrice || '0');
    const tracked = itemType === 'SERVICE' ? false : isStockTracked;
    const qty = tracked ? parseInt(quantity || '0', 10) : 0;
    const threshold = tracked ? parseInt(lowStockThreshold || '5', 10) : 0;

    const generatedSku = sku.trim() || `SKU-${Date.now().toString().slice(-6)}`;

    onSubmit({
      name: name.trim(),
      sku: generatedSku,
      category,
      itemType,
      isStockTracked: tracked,
      isActive: true,
      unit,
      purchasePricePaise: pPricePaise,
      sellingPricePaise: sPricePaise,
      availableQuantity: qty,
      lowStockThreshold: threshold,
    });

    setName('');
    setSku('');
    setPurchasePrice('');
    setSellingPrice('');
    setQuantity('10');
    setItemType('PRODUCT');
    setIsStockTracked(true);
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center">
              {itemType === 'SERVICE' ? (
                <Wrench className="w-5 h-5 stroke-[2.2]" />
              ) : (
                <Boxes className="w-5 h-5 stroke-[2.2]" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">{t.addProduct}</h2>
              <p className="text-xs text-slate-500">Product or Service · Optional Stock Tracking</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="my-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 my-4 overflow-y-auto pr-1">
          {/* Type Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => handleTypeChange('PRODUCT')}
              className={`py-2 rounded-lg text-xs font-bold transition-all ${
                itemType === 'PRODUCT'
                  ? 'bg-white text-purple-700 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              Product (Goods)
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('SERVICE')}
              className={`py-2 rounded-lg text-xs font-bold transition-all ${
                itemType === 'SERVICE'
                  ? 'bg-white text-purple-700 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              {t.serviceLabel}
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {itemType === 'SERVICE' ? 'Service Name *' : 'Product / Item Name *'}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder={itemType === 'SERVICE' ? 'e.g. Haircut, Blouse Stitching, Tap Repair' : 'e.g. Basmati Rice 5kg, Tata Salt 1kg'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 font-medium"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t.categoryLabel}
              </label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
              >
                {MASTER_CATEGORIES.map(c => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Unit
              </label>
              <select
                value={unit}
                onChange={e => setUnit(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
              >
                <option value="pcs">pcs (Pieces)</option>
                <option value="packet">packet (pkt)</option>
                <option value="kg">kg (Kilogram)</option>
                <option value="g">g (Gram)</option>
                <option value="litre">litre (L)</option>
                <option value="ml">ml</option>
                <option value="box">box</option>
                <option value="bottle">bottle</option>
                <option value="dozen">dozen</option>
                <option value="metre">metre</option>
                <option value="pair">pair</option>
                <option value="service">service</option>
                <option value="job">job</option>
                <option value="visit">visit</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Buy / Cost (₹)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={purchasePrice}
                onChange={e => setPurchasePrice(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Sale / Charge (₹) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={sellingPrice}
                onChange={e => setSellingPrice(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold text-purple-900"
              />
            </div>
          </div>

          {itemType === 'PRODUCT' && (
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs font-bold text-slate-700">
                  Track Reference Stock Quantity
                </span>
                <input
                  type="checkbox"
                  checked={isStockTracked}
                  onChange={e => setIsStockTracked(e.target.checked)}
                  className="w-4 h-4 accent-purple-600 rounded"
                />
              </label>

              {isStockTracked && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Opening Quantity
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={quantity}
                      onChange={e => setQuantity(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-sm font-bold bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Low Stock Alert At
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={lowStockThreshold}
                      onChange={e => setLowStockThreshold(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-sm font-bold bg-white"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              SKU / Code (Optional)
            </label>
            <input
              type="text"
              value={sku}
              onChange={e => setSku(e.target.value)}
              placeholder="Auto-generated if empty"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-xs transition-colors"
            >
              {t.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
