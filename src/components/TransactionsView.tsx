import React, { useState } from 'react';
import {
  Search,
  Filter,
  Trash2,
  Edit2,
  ArrowUpRight,
  ArrowDownLeft,
  HandCoins,
  Receipt,
  CheckCircle2,
  X,
  Plus
} from 'lucide-react';
import { Transaction, TransactionType, CurrencyType } from '../types';
import { formatCurrency } from '../lib/db';

interface TransactionsViewProps {
  transactions: Transaction[];
  onUpdateTransaction: (updated: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onAddManualTransaction: (tx: Omit<Transaction, 'id' | 'createdAt'>) => void;
  darkMode: boolean;
  currency: CurrencyType;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  transactions,
  onUpdateTransaction,
  onDeleteTransaction,
  onAddManualTransaction,
  darkMode,
  currency
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedType, setSelectedType] = useState<TransactionType | 'all'>('all');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Manual Add Form State
  const [newType, setNewType] = useState<TransactionType>('expense');
  const [newAmount, setNewAmount] = useState('');
  const [newCategory, setNewCategory] = useState('غذا و خوراکی');
  const [newPerson, setNewPerson] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newDate, setNewDate] = useState(new Date().toISOString().split('T')[0]);

  // Filtered transactions
  const filtered = transactions.filter((tx) => {
    const matchesSearch =
      tx.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tx.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (tx.person && tx.person.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesType = selectedType === 'all' || tx.type === selectedType;

    return matchesSearch && matchesType;
  });

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    onUpdateTransaction(editingTx);
    setEditingTx(null);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseInt(newAmount, 10);
    if (isNaN(amt) || amt <= 0) {
      alert('لطفاً مبلغ معتبری وارد کنید.');
      return;
    }

    onAddManualTransaction({
      type: newType,
      amount: amt,
      category: newCategory,
      person: newPerson.trim() || undefined,
      description: newDescription.trim() || 'تراکنش جدید',
      date: newDate
    });

    setIsAddModalOpen(false);
    setNewAmount('');
    setNewPerson('');
    setNewDescription('');
  };

  return (
    <div className={`p-4 space-y-4 overflow-y-auto h-full ${darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-800'}`}>
      {/* Search & Add Header Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className={`flex-1 flex items-center gap-2 px-3 py-2 rounded-2xl border text-xs ${
          darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <Search className="w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="جستجو بر اساس عنوان، دسته‌بندی یا طرف حساب..."
            className="w-full bg-transparent focus:outline-none"
          />
          {searchTerm && (
            <button onClick={() => setSearchTerm('')} className="text-slate-400 hover:text-slate-200">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          onClick={() => setIsAddModalOpen(true)}
          className="p-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1 shadow-md shrink-0"
          title="افزودن دستی تراکنش"
        >
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">تراکنش جدید</span>
        </button>
      </div>

      {/* Type Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 text-xs font-medium">
        {[
          { id: 'all', label: 'همه' },
          { id: 'expense', label: 'هزینه‌ها' },
          { id: 'income', label: 'درآمدها' },
          { id: 'lend', label: 'طلب‌ها' },
          { id: 'borrow', label: 'بدهی‌ها' },
          { id: 'settlement', label: 'تسویه‌ها' }
        ].map((p) => (
          <button
            key={p.id}
            onClick={() => setSelectedType(p.id as any)}
            className={`px-3 py-1.5 rounded-xl border transition-all shrink-0 ${
              selectedType === p.id
                ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                : darkMode
                ? 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Transactions List */}
      {filtered.length === 0 ? (
        <div className="text-center py-12 text-slate-400 text-xs">
          تراکنشی مطابق با فیلتر جستجوی شما پیدا نشد.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((tx) => (
            <div
              key={tx.id}
              className={`p-3.5 rounded-2xl border flex items-center justify-between transition-colors ${
                darkMode ? 'bg-slate-900 border-slate-800 hover:border-slate-700' : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              {/* Icon & Details */}
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  tx.type === 'expense' ? 'bg-rose-500/10 text-rose-500' :
                  tx.type === 'income' ? 'bg-emerald-500/10 text-emerald-500' :
                  tx.type === 'lend' ? 'bg-amber-500/10 text-amber-500' :
                  tx.type === 'borrow' ? 'bg-indigo-500/10 text-indigo-500' : 'bg-teal-500/10 text-teal-500'
                }`}>
                  {tx.type === 'expense' && <ArrowUpRight className="w-5 h-5" />}
                  {tx.type === 'income' && <ArrowDownLeft className="w-5 h-5" />}
                  {tx.type === 'lend' && <HandCoins className="w-5 h-5" />}
                  {tx.type === 'borrow' && <Receipt className="w-5 h-5" />}
                  {tx.type === 'settlement' && <CheckCircle2 className="w-5 h-5" />}
                </div>

                <div>
                  <h4 className="font-bold text-sm leading-snug">{tx.description}</h4>
                  <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                    <span className="px-1.5 py-0.5 rounded bg-slate-800/40">{tx.category}</span>
                    {tx.person && <span>طرف حساب: {tx.person}</span>}
                    <span>• {tx.date}</span>
                  </div>
                </div>
              </div>

              {/* Amount & Actions */}
              <div className="flex items-center gap-3">
                <div className="text-left">
                  <span className={`font-bold text-sm ${
                    tx.type === 'expense' ? 'text-rose-500' :
                    tx.type === 'income' ? 'text-emerald-500' :
                    tx.type === 'lend' ? 'text-amber-500' :
                    tx.type === 'borrow' ? 'text-indigo-500' : 'text-teal-500'
                  }`}>
                    {tx.type === 'expense' || tx.type === 'lend' ? '-' : '+'}
                    {formatCurrency(tx.amount, currency)}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setEditingTx(tx)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-blue-400 hover:bg-slate-800/40 transition-colors"
                    title="ویرایش"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => onDeleteTransaction(tx.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800/40 transition-colors"
                    title="حذف"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Manual Add Transaction Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-md p-5 rounded-3xl border shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'
          }`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-800">
              <h3 className="font-bold text-base">ثبت تراکنش جدید</h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="text-slate-400 font-medium block mb-1">نوع تراکنش:</label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as TransactionType)}
                  className={`w-full px-3 py-2 rounded-xl border ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'}`}
                >
                  <option value="expense">هزینه (پرداختی)</option>
                  <option value="income">درآمد (دریافتی)</option>
                  <option value="lend">طلبکاری (وام دادن)</option>
                  <option value="borrow">بدهکاری (وام گرفتن)</option>
                  <option value="settlement">تسویه‌حساب</option>
                </select>
              </div>

              <div>
                <label className="text-slate-400 font-medium block mb-1">مبلغ (تومان):</label>
                <input
                  type="number"
                  value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value)}
                  placeholder="مثلاً ۵۰,۰۰۰"
                  className={`w-full px-3 py-2 rounded-xl border ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'}`}
                  required
                />
              </div>

              <div>
                <label className="text-slate-400 font-medium block mb-1">شرح / عنوان:</label>
                <input
                  type="text"
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="مثلاً: خرید ناهار، کرایه تاکسی..."
                  className={`w-full px-3 py-2 rounded-xl border ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'}`}
                  required
                />
              </div>

              <div>
                <label className="text-slate-400 font-medium block mb-1">دسته‌بندی:</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'}`}
                >
                  <option value="غذا و خوراکی">غذا و خوراکی</option>
                  <option value="حمل و نقل">حمل و نقل</option>
                  <option value="خرید و مایحتاج">خرید و مایحتاج</option>
                  <option value="حقوق و درآمد">حقوق و درآمد</option>
                  <option value="طلا و سکه">طلا و سکه</option>
                  <option value="کریپتو و ارز دیجیتال">کریپتو و ارز دیجیتال</option>
                  <option value="سهام و بورس">سهام و بورس</option>
                  <option value="سرمایه‌گذاری">سرمایه‌گذاری</option>
                  <option value="قبوض و اجاره">قبوض و اجاره</option>
                  <option value="سلامت و درمان">سلامت و درمان</option>
                  <option value="تفریح و ورزش">تفریح و ورزش</option>
                  <option value="قرض و طلب">قرض و طلب</option>
                  <option value="سایر">سایر (امکان تایپ دلخواه)</option>
                </select>
                {newCategory === 'سایر (امکان تایپ دلخواه)' && (
                  <input
                    type="text"
                    placeholder="نام دسته‌بندی جدید را بنویسید..."
                    onBlur={(e) => {
                      if (e.target.value.trim()) setNewCategory(e.target.value.trim());
                    }}
                    className={`w-full mt-2 px-3 py-2 rounded-xl border ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'}`}
                  />
                )}
              </div>

              <div>
                <label className="text-slate-400 font-medium block mb-1">طرف حساب (اختیاری):</label>
                <input
                  type="text"
                  value={newPerson}
                  onChange={(e) => setNewPerson(e.target.value)}
                  placeholder="مثلاً: علی، مامان، شرکت..."
                  className={`w-full px-3 py-2 rounded-xl border ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'}`}
                />
              </div>

              <div>
                <label className="text-slate-400 font-medium block mb-1">تاریخ:</label>
                <input
                  type="date"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'}`}
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold"
                >
                  ذخیره
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingTx && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-md p-5 rounded-3xl border shadow-2xl space-y-4 ${
            darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'
          }`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-800">
              <h3 className="font-bold text-base">ویرایش تراکنش</h3>
              <button onClick={() => setEditingTx(null)} className="text-slate-400 hover:text-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="text-slate-400 font-medium block mb-1">مبلغ (تومان):</label>
                <input
                  type="number"
                  value={editingTx.amount}
                  onChange={(e) => setEditingTx({ ...editingTx, amount: parseInt(e.target.value, 10) || 0 })}
                  className={`w-full px-3 py-2 rounded-xl border ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'}`}
                  required
                />
              </div>

              <div>
                <label className="text-slate-400 font-medium block mb-1">شرح:</label>
                <input
                  type="text"
                  value={editingTx.description}
                  onChange={(e) => setEditingTx({ ...editingTx, description: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'}`}
                  required
                />
              </div>

              <div>
                <label className="text-slate-400 font-medium block mb-1">دسته‌بندی:</label>
                <input
                  type="text"
                  value={editingTx.category}
                  onChange={(e) => setEditingTx({ ...editingTx, category: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'}`}
                />
              </div>

              <div>
                <label className="text-slate-400 font-medium block mb-1">طرف حساب:</label>
                <input
                  type="text"
                  value={editingTx.person || ''}
                  onChange={(e) => setEditingTx({ ...editingTx, person: e.target.value || undefined })}
                  className={`w-full px-3 py-2 rounded-xl border ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'}`}
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingTx(null)}
                  className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold"
                >
                  اعمال تغییرات
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
