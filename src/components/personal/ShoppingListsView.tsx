/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  ListTodo,
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  X,
  Share2,
  Printer,
  Sparkles,
  ShoppingBag
} from 'lucide-react';
import { ShoppingList, ShoppingListItem, UserProfile } from '../../types';
import { formatCurrency, rupeesToPaise } from '../../utils/money';
import { getTranslation } from '../../i18n/translations';

interface ShoppingListsViewProps {
  user: UserProfile;
  lists: ShoppingList[];
  onCreateList: (title: string, category: ShoppingList['category']) => void;
  onAddItem: (listId: string, item: Omit<ShoppingListItem, 'id' | 'isCompleted'>) => void;
  onToggleItem: (listId: string, itemId: string) => void;
  onDeleteItem: (listId: string, itemId: string) => void;
  onDeleteList: (listId: string) => void;
}

export const ShoppingListsView: React.FC<ShoppingListsViewProps> = ({
  user,
  lists,
  onCreateList,
  onAddItem,
  onToggleItem,
  onDeleteItem,
  onDeleteList,
}) => {
  const t = getTranslation(user.language);

  const [activeListId, setActiveListId] = useState<string>(lists[0]?.id || '');

  // Modals
  const [isCreateListOpen, setIsCreateListOpen] = useState(false);
  const [newListTitle, setNewListTitle] = useState('');
  const [newListCategory, setNewListCategory] = useState<ShoppingList['category']>('Grocery');

  // Add Item Inputs
  const [itemName, setItemName] = useState('');
  const [itemQuantity, setItemQuantity] = useState('');
  const [itemCostRupees, setItemCostRupees] = useState('');

  const currentList = lists.find(l => l.id === activeListId) || lists[0];

  const handleCreateListSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListTitle.trim()) return;
    onCreateList(newListTitle.trim(), newListCategory);
    setNewListTitle('');
    setIsCreateListOpen(false);
  };

  const handleAddItemSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentList || !itemName.trim()) return;

    onAddItem(currentList.id, {
      name: itemName.trim(),
      text: itemName.trim(),
      quantity: itemQuantity.trim() || undefined,
      estimatedPricePaise: itemCostRupees ? rupeesToPaise(Number(itemCostRupees)) : undefined,
    });

    setItemName('');
    setItemQuantity('');
    setItemCostRupees('');
  };

  const completedCount = currentList?.items.filter(i => i.isCompleted).length || 0;
  const totalCount = currentList?.items.length || 0;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div className="space-y-5 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <ListTodo className="w-6 h-6 text-blue-600" />
            Shopping &amp; To-Do Lists
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Create grocery, kirana, household and weekly market checklists
          </p>
        </div>

        <button
          onClick={() => setIsCreateListOpen(true)}
          className="py-2.5 px-4 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm shadow-blue-500/20 transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          Create New List
        </button>
      </div>

      {/* List Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {lists.map(list => {
          const isActive = list.id === (currentList?.id || activeListId);
          return (
            <button
              key={list.id}
              onClick={() => setActiveListId(list.id)}
              className={`px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-2 shrink-0 ${
                isActive
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <span>{list.title}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                  isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {list.items.length}
              </span>
            </button>
          );
        })}
      </div>

      {currentList ? (
        <div className="space-y-4">
          {/* Active List Card */}
          <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-extrabold text-slate-900">{currentList.title}</h2>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                    {currentList.category}
                  </span>
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {completedCount} of {totalCount} items completed ({progressPercent}%)
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => onDeleteList(currentList.id)}
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                  title="Delete this entire list"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-blue-600 rounded-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {/* Add Item Form */}
            <form onSubmit={handleAddItemSubmit} className="pt-2">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  required
                  value={itemName}
                  onChange={e => setItemName(e.target.value)}
                  placeholder="Item name (e.g. Sona Masoori Rice, Milk, Detergent)"
                  className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <input
                  type="text"
                  value={itemQuantity}
                  onChange={e => setItemQuantity(e.target.value)}
                  placeholder="Qty (e.g. 5 kg, 2 pkts)"
                  className="w-full sm:w-28 px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <input
                  type="number"
                  min="0"
                  value={itemCostRupees}
                  onChange={e => setItemCostRupees(e.target.value)}
                  placeholder="Est ₹"
                  className="w-full sm:w-24 px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <button
                  type="submit"
                  className="py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-1 shadow-xs shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </form>

            {/* Items List */}
            {currentList.items.length === 0 ? (
              <div className="py-10 text-center text-slate-400">
                <ShoppingBag className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                <p className="font-semibold text-slate-600">List is empty</p>
                <p className="text-xs text-slate-400">Add items using the input box above</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 pt-2">
                {currentList.items.map(item => (
                  <div
                    key={item.id}
                    className={`py-3 flex items-center justify-between gap-3 transition-opacity ${
                      item.isCompleted ? 'opacity-50' : 'opacity-100'
                    }`}
                  >
                    <div
                      onClick={() => onToggleItem(currentList.id, item.id)}
                      className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                    >
                      <button
                        type="button"
                        className="text-blue-600 hover:text-blue-800 shrink-0"
                      >
                        {item.isCompleted ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        ) : (
                          <Circle className="w-5 h-5 text-slate-300" />
                        )}
                      </button>

                      <div className="min-w-0">
                        <span
                          className={`font-bold text-xs sm:text-sm text-slate-900 block truncate ${
                            item.isCompleted ? 'line-through text-slate-400' : ''
                          }`}
                        >
                          {item.name || item.text}
                        </span>
                        {item.quantity && (
                          <span className="text-[11px] text-slate-500">{item.quantity}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {item.estimatedPricePaise ? (
                        <span className="font-bold text-xs text-slate-600 tabular-nums">
                          {formatCurrency(item.estimatedPricePaise)}
                        </span>
                      ) : null}
                      <button
                        onClick={() => onDeleteItem(currentList.id, item.id)}
                        className="p-1 rounded-lg text-slate-300 hover:text-rose-600 transition-colors"
                        title="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* CREATE NEW LIST MODAL */}
      {isCreateListOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <form
            onSubmit={handleCreateListSubmit}
            className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-slate-100 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">Create New List</h3>
              <button
                type="button"
                onClick={() => setIsCreateListOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">List Title</label>
              <input
                type="text"
                required
                value={newListTitle}
                onChange={e => setNewListTitle(e.target.value)}
                placeholder="e.g. Monthly Grocery, Diwali Shopping, Rythu Bazaar"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                autoFocus
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={newListCategory}
                onChange={e => setNewListCategory(e.target.value as any)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
              >
                <option value="Grocery">Grocery</option>
                <option value="Household">Household</option>
                <option value="To-Do">To-Do List</option>
                <option value="Festival">Festival Shopping</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="pt-2 flex gap-2">
              <button
                type="button"
                onClick={() => setIsCreateListOpen(false)}
                className="flex-1 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
