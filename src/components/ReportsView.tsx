import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  PieChart,
  Calendar,
  Layers,
  ArrowUpRight,
  ArrowDownLeft,
  Users,
  Building2,
  Plus,
  Coins,
  Edit2,
  Trash2,
  DollarSign,
  CheckCircle2,
  X,
  RefreshCw,
  Printer,
  Share2,
  Send,
  FileText,
  Copy,
  MessageSquare,
  Check
} from 'lucide-react';
import { Transaction, CurrencyType, AssetItem, AssetCategory } from '../types';
import { formatCurrency, calculateCategoryBreakdown, calculateStats, loadAssets, saveAssets } from '../lib/db';

interface ReportsViewProps {
  transactions: Transaction[];
  darkMode: boolean;
  currency: CurrencyType;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  transactions,
  darkMode,
  currency
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'overview' | 'assets'>('overview');
  const [timeFilter, setTimeFilter] = useState<'all' | 'month' | 'week'>('month');

  // Asset portfolio state
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [showAddAssetModal, setShowAddAssetModal] = useState(false);
  const [editingAsset, setEditingAsset] = useState<AssetItem | null>(null);

  // New Asset Form State
  const [assetName, setAssetName] = useState('');
  const [assetCategory, setAssetCategory] = useState<AssetCategory>('stock');
  const [assetQuantity, setAssetQuantity] = useState('');
  const [assetUnit, setAssetUnit] = useState('سهم');
  const [assetPurchaseUnitPrice, setAssetPurchaseUnitPrice] = useState('');
  const [assetCurrentUnitPrice, setAssetCurrentUnitPrice] = useState('');
  const [assetNotes, setAssetNotes] = useState('');

  // Quick price edit state
  const [quickUpdateAssetId, setQuickUpdateAssetId] = useState<string | null>(null);
  const [quickNewPriceInput, setQuickNewPriceInput] = useState('');

  // Export & Share State
  const [showShareModal, setShowShareModal] = useState(false);
  const [recipientPhone, setRecipientPhone] = useState('');
  const [copiedSuccess, setCopiedSuccess] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    setAssets(loadAssets());
  }, []);

  // Filter transactions based on time range
  const now = new Date();
  const filteredTxs = transactions.filter((t) => {
    if (timeFilter === 'all') return true;
    const txDate = new Date(t.date);

    if (timeFilter === 'week') {
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(now.getDate() - 7);
      return txDate >= oneWeekAgo;
    }

    if (timeFilter === 'month') {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(now.getDate() - 30);
      return txDate >= thirtyDaysAgo;
    }

    return true;
  });

  const stats = calculateStats(filteredTxs);
  const categoryBreakdown = calculateCategoryBreakdown(filteredTxs);

  // Calculate Asset Portfolio Totals
  let totalAssetPurchaseCost = 0;
  let totalAssetCurrentValuation = 0;

  assets.forEach((item) => {
    totalAssetPurchaseCost += item.totalPurchaseCost;
    totalAssetCurrentValuation += item.quantity * item.currentUnitPrice;
  });

  const totalAssetProfitLoss = totalAssetCurrentValuation - totalAssetPurchaseCost;
  const totalAssetReturnPct = totalAssetPurchaseCost > 0
    ? ((totalAssetProfitLoss / totalAssetPurchaseCost) * 100).toFixed(1)
    : '0';

  // Generate Formatted Text Report for SMS / Messaging
  const generateFormattedReportText = () => {
    const periodStr = timeFilter === 'week' ? '۷ روز گذشته' : timeFilter === 'month' ? '۳۰ روز گذشته' : 'کل دوره';
    const dateStr = new Date().toLocaleDateString('fa-IR');

    if (activeSubTab === 'overview') {
      let msg = `📊 گزارش مالی شخصی (حسابدار هوشمند)\n`;
      msg += `🗓️ بازه: ${periodStr} (${dateStr})\n`;
      msg += `-----------------------------\n`;
      msg += `💰 موجودی خالص: ${formatCurrency(stats.balance, currency)}\n`;
      msg += `📥 درآمد کل: ${formatCurrency(stats.totalIncome, currency)}\n`;
      msg += `📤 هزینه کل: ${formatCurrency(stats.totalExpense, currency)}\n`;
      msg += `-----------------------------\n`;
      msg += `👥 طلبکاری‌ها: ${formatCurrency(stats.totalLend, currency)}\n`;
      msg += `👥 بدهکاری‌ها: ${formatCurrency(stats.totalBorrow, currency)}\n`;
      if (categoryBreakdown.length > 0) {
        msg += `-----------------------------\n`;
        msg += `📂 بیشترین هزینه‌ها:\n`;
        categoryBreakdown.slice(0, 3).forEach((cat) => {
          msg += `• ${cat.category}: ${formatCurrency(cat.amount, currency)} (${cat.percentage}٪)\n`;
        });
      }
      msg += `\nارسال‌شده از حسابدار شخصی 📱`;
      return msg;
    } else {
      let msg = `📈 گزارش سبد دارایی‌ها و سرمایه‌گذاری\n`;
      msg += `🗓️ تاریخ: ${dateStr}\n`;
      msg += `-----------------------------\n`;
      msg += `💎 ارزش روز کل سبد: ${formatCurrency(totalAssetCurrentValuation, currency)}\n`;
      msg += `💵 بهای تمام‌شده: ${formatCurrency(totalAssetPurchaseCost, currency)}\n`;
      msg += `📊 سود/زیان کل: ${totalAssetProfitLoss >= 0 ? '+' : ''}${formatCurrency(totalAssetProfitLoss, currency)} (${totalAssetReturnPct}٪)\n`;
      msg += `-----------------------------\n`;
      msg += `📦 فهرست دارایی‌ها:\n`;
      assets.forEach((a) => {
        const val = a.quantity * a.currentUnitPrice;
        msg += `• ${a.name}: ${a.quantity} ${a.unit} (ارزش: ${formatCurrency(val, currency)})\n`;
      });
      msg += `\nارسال‌شده از حسابدار شخصی 📱`;
      return msg;
    }
  };

  // PDF Print Trigger
  const handlePrintPDF = () => {
    window.print();
  };

  // Direct SMS Trigger
  const handleSendSMS = () => {
    const text = generateFormattedReportText();
    const cleanPhone = recipientPhone.replace(/\s+/g, '');
    const smsUrl = cleanPhone ? `sms:${cleanPhone}?body=${encodeURIComponent(text)}` : `sms:?body=${encodeURIComponent(text)}`;
    window.open(smsUrl, '_self');
  };

  // Web Share API
  const handleNativeShare = async () => {
    const text = generateFormattedReportText();
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'گزارش مالی',
          text: text
        });
      } catch (err) {
        console.log('Share error or canceled', err);
      }
    } else {
      handleCopyReportText();
    }
  };

  // Copy to Clipboard
  const handleCopyReportText = () => {
    const text = generateFormattedReportText();
    navigator.clipboard.writeText(text);
    setCopiedSuccess(true);
    setToastMessage('متن گزارش با موفقیت کپی شد!');
    setTimeout(() => {
      setCopiedSuccess(false);
      setToastMessage(null);
    }, 4000);
  };

  // Handle Add/Edit Asset Submit
  const handleAssetFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetName.trim()) {
      alert('لطفاً نام دارایی را وارد کنید.');
      return;
    }

    const qty = parseFloat(assetQuantity) || 0;
    const purchaseUnitPrice = parseFloat(assetPurchaseUnitPrice) || 0;
    const currentUnitPrice = parseFloat(assetCurrentUnitPrice) || purchaseUnitPrice;

    if (qty <= 0) {
      alert('لطفاً مقدار یا تعداد معتبری وارد کنید.');
      return;
    }

    const totalCost = Math.round(qty * purchaseUnitPrice);

    if (editingAsset) {
      const updated = assets.map((a) => {
        if (a.id === editingAsset.id) {
          return {
            ...a,
            name: assetName.trim(),
            category: assetCategory,
            quantity: qty,
            unit: assetUnit.trim() || 'واحد',
            purchaseUnitPrice,
            totalPurchaseCost: totalCost,
            currentUnitPrice,
            notes: assetNotes.trim(),
            updatedAt: Date.now()
          };
        }
        return a;
      });
      setAssets(updated);
      saveAssets(updated);
    } else {
      const newAsset: AssetItem = {
        id: 'asset_' + Date.now(),
        name: assetName.trim(),
        category: assetCategory,
        quantity: qty,
        unit: assetUnit.trim() || 'واحد',
        purchaseUnitPrice,
        totalPurchaseCost: totalCost,
        currentUnitPrice,
        notes: assetNotes.trim(),
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      const updated = [newAsset, ...assets];
      setAssets(updated);
      saveAssets(updated);
    }

    // Reset Form
    setShowAddAssetModal(false);
    setEditingAsset(null);
    setAssetName('');
    setAssetQuantity('');
    setAssetPurchaseUnitPrice('');
    setAssetCurrentUnitPrice('');
    setAssetNotes('');
  };

  // Quick Price Update
  const handleQuickPriceUpdate = (assetId: string) => {
    const newPrice = parseFloat(quickNewPriceInput);
    if (isNaN(newPrice) || newPrice < 0) {
      alert('لطفاً قیمت معتبری وارد کنید.');
      return;
    }

    const updated = assets.map((a) => {
      if (a.id === assetId) {
        return {
          ...a,
          currentUnitPrice: newPrice,
          updatedAt: Date.now()
        };
      }
      return a;
    });

    setAssets(updated);
    saveAssets(updated);
    setQuickUpdateAssetId(null);
    setQuickNewPriceInput('');
  };

  // Delete Asset
  const handleDeleteAsset = (id: string) => {
    if (confirm('آیا از حذف این دارایی مطمئن هستید؟')) {
      const updated = assets.filter((a) => a.id !== id);
      setAssets(updated);
      saveAssets(updated);
    }
  };

  const getCategoryLabel = (cat: AssetCategory) => {
    switch (cat) {
      case 'stock': return '📈 سهام و بورس';
      case 'crypto': return '🪙 تتر و رمزارز';
      case 'currency': return '💵 ارز (دلار/یورو)';
      case 'gold': return '🥇 طلا و سکه';
      case 'real_estate': return '🏙️ زمین و ملک';
      default: return '📦 سایر دارایی‌ها';
    }
  };

  return (
    <div className={`p-4 space-y-5 overflow-y-auto h-full ${darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-800'}`}>
      
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-emerald-600 text-white font-bold text-xs shadow-2xl flex items-center gap-2 animate-bounce">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header with PDF & SMS Export Action Buttons */}
      <div className="flex items-center justify-between gap-2 border-b pb-3 border-slate-800/50">
        <div className="flex items-center gap-2">
          <PieChart className="w-5 h-5 text-blue-500" />
          <h2 className="font-extrabold text-sm sm:text-base text-slate-100">گزارشات و خروجی مالی</h2>
        </div>

        <div className="flex items-center gap-2">
          {/* PDF Export Button */}
          <button
            onClick={handlePrintPDF}
            className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition-all active:scale-95"
            title="دانلود / چاپ PDF گزارش"
          >
            <Printer className="w-4 h-4" />
            <span className="hidden sm:inline">دانلود</span> PDF
          </button>

          {/* SMS / Share Button */}
          <button
            onClick={() => setShowShareModal(true)}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition-all active:scale-95"
            title="ارسال گزارش با پیامک (SMS)"
          >
            <MessageSquare className="w-4 h-4" />
            <span>ارسال با پیامک</span>
          </button>
        </div>
      </div>

      {/* Top Toggle Bar: Overview vs Asset Portfolio P&L */}
      <div className={`p-1 rounded-2xl flex items-center border text-xs font-bold gap-1 ${
        darkMode ? 'bg-slate-900 border-slate-800' : 'bg-slate-200/80 border-slate-300'
      }`}>
        <button
          onClick={() => setActiveSubTab('overview')}
          className={`flex-1 py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all ${
            activeSubTab === 'overview'
              ? 'bg-blue-600 text-white shadow-md font-extrabold'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <PieChart className="w-4 h-4" />
          <span>خلاصه مالی و هزینه‌ها</span>
        </button>

        <button
          onClick={() => setActiveSubTab('assets')}
          className={`flex-1 py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all ${
            activeSubTab === 'assets'
              ? 'bg-emerald-600 text-white shadow-md font-extrabold'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>سبد دارایی‌ها و سود/زیان ({assets.length})</span>
        </button>
      </div>

      {/* ========================================================= */}
      {/* SUB-TAB 1: FINANCIAL OVERVIEW & EXPENSES                  */}
      {/* ========================================================= */}
      {activeSubTab === 'overview' && (
        <div className="space-y-5 animate-fade-in">
          {/* Time Filter Bar */}
          <div className={`p-1.5 rounded-2xl flex items-center justify-between border ${
            darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <span className="text-xs font-semibold text-slate-400 px-3">بازه زمانی:</span>
            <div className="flex gap-1">
              {[
                { id: 'week', label: 'این هفته' },
                { id: 'month', label: 'این ماه' },
                { id: 'all', label: 'همه زمان‌ها' }
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => setTimeFilter(item.id as any)}
                  className={`text-xs px-3 py-1.5 rounded-xl font-medium transition-all ${
                    timeFilter === item.id
                      ? 'bg-blue-600 text-white shadow-sm'
                      : darkMode
                      ? 'text-slate-400 hover:text-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Main Balance Hero Card */}
          <div className="p-5 rounded-3xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 text-white shadow-lg shadow-blue-500/15 space-y-4 relative overflow-hidden">
            <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-white/10 rounded-full blur-2xl" />
            
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wallet className="w-5 h-5 text-cyan-200" />
                <span className="text-xs font-medium text-cyan-100">خلاصه موجودی خالص</span>
              </div>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-md">
                {timeFilter === 'week' ? '۷ روز گذشته' : timeFilter === 'month' ? '۳۰ روز گذشته' : 'کل دوره'}
              </span>
            </div>

            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                {formatCurrency(stats.balance, currency)}
              </h2>
              <p className="text-xs text-blue-100 mt-1">
                {stats.balance >= 0 ? 'تراز مالی شما مثبت است 🟢' : 'تراز مالی شما منفی است 🔴'}
              </p>
            </div>

            {/* Income vs Expense Pills */}
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/20 text-xs">
              <div className="flex items-center gap-2 bg-white/10 p-2.5 rounded-2xl backdrop-blur-sm">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/30 flex items-center justify-center text-emerald-200">
                  <ArrowDownLeft className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] text-blue-100 block">درآمد کل</span>
                  <strong className="text-sm font-bold">{formatCurrency(stats.totalIncome, currency)}</strong>
                </div>
              </div>

              <div className="flex items-center gap-2 bg-white/10 p-2.5 rounded-2xl backdrop-blur-sm">
                <div className="w-8 h-8 rounded-xl bg-rose-500/30 flex items-center justify-center text-rose-200">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] text-blue-100 block">هزینه کل</span>
                  <strong className="text-sm font-bold">{formatCurrency(stats.totalExpense, currency)}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Debts & Loans Summary Row */}
          <div className="grid grid-cols-2 gap-3">
            <div className={`p-4 rounded-2xl border flex items-center gap-3 ${
              darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">طلبکاری‌ها (وام داده)</span>
                <strong className="text-sm font-bold text-amber-500">
                  {formatCurrency(stats.totalLend, currency)}
                </strong>
              </div>
            </div>

            <div className={`p-4 rounded-2xl border flex items-center gap-3 ${
              darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">بدهکاری‌ها (وام گرفته)</span>
                <strong className="text-sm font-bold text-indigo-500">
                  {formatCurrency(stats.totalBorrow, currency)}
                </strong>
              </div>
            </div>
          </div>

          {/* Category Expenses Breakdown */}
          <div className={`p-5 rounded-3xl border space-y-4 ${
            darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PieChart className="w-5 h-5 text-blue-500" />
                <h3 className="font-bold text-sm">دسته‌بندی هزینه‌ها</h3>
              </div>
              <span className="text-xs text-slate-400 font-medium">
                {categoryBreakdown.length} دسته‌بندی
              </span>
            </div>

            {categoryBreakdown.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-xs">
                هیچ هزینه‌ای برای این بازه زمانی ثبت نشده است.
              </div>
            ) : (
              <div className="space-y-3">
                {categoryBreakdown.map((cat, i) => (
                  <div key={i} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="font-medium">{cat.category}</span>
                      </div>
                      <div className="flex items-center gap-2 font-bold">
                        <span>{formatCurrency(cat.amount, currency)}</span>
                        <span className="text-[10px] text-slate-400 font-normal">({cat.percentage}٪)</span>
                      </div>
                    </div>

                    <div className={`w-full h-2 rounded-full overflow-hidden ${
                      darkMode ? 'bg-slate-800' : 'bg-slate-100'
                    }`}>
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(cat.percentage, 4)}%`,
                          backgroundColor: cat.color
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* SUB-TAB 2: ASSETS & INVESTMENT PORTFOLIO P&L              */}
      {/* ========================================================= */}
      {activeSubTab === 'assets' && (
        <div className="space-y-4 animate-fade-in">
          {/* Asset Portfolio Summary Hero Card */}
          <div className="p-5 rounded-3xl bg-gradient-to-tr from-slate-900 via-emerald-950 to-teal-900 text-white border border-emerald-500/30 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-emerald-400" />
                <span className="text-xs font-extrabold text-emerald-200">مدیریت سبد دارایی‌ها و سرمایه‌گذاری</span>
              </div>
              <button
                onClick={() => {
                  setEditingAsset(null);
                  setAssetName('');
                  setAssetQuantity('');
                  setAssetPurchaseUnitPrice('');
                  setAssetCurrentUnitPrice('');
                  setAssetNotes('');
                  setShowAddAssetModal(true);
                }}
                className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1 shadow-md transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>دارایی جدید</span>
              </button>
            </div>

            {/* Total Valuation & Cost */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <span className="text-[11px] text-slate-300 block">ارزش روز کل سبد:</span>
                <h3 className="text-2xl font-extrabold text-emerald-300 tracking-tight mt-0.5">
                  {formatCurrency(totalAssetCurrentValuation, currency)}
                </h3>
              </div>

              <div>
                <span className="text-[11px] text-slate-300 block">بهای تمام‌شده (خرید اولیه):</span>
                <h4 className="text-lg font-bold text-slate-300 tracking-tight mt-0.5">
                  {formatCurrency(totalAssetPurchaseCost, currency)}
                </h4>
              </div>
            </div>

            {/* Global Profit or Loss Highlight Box (GREEN / RED) */}
            <div className={`p-3.5 rounded-2xl border flex items-center justify-between text-xs font-bold ${
              totalAssetProfitLoss > 0
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                : totalAssetProfitLoss < 0
                ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                : 'bg-slate-800 border-slate-700 text-slate-300'
            }`}>
              <div className="flex items-center gap-2">
                {totalAssetProfitLoss > 0 ? (
                  <TrendingUp className="w-5 h-5 text-emerald-400" />
                ) : totalAssetProfitLoss < 0 ? (
                  <TrendingDown className="w-5 h-5 text-rose-400" />
                ) : (
                  <RefreshCw className="w-5 h-5 text-slate-400" />
                )}
                <span>
                  {totalAssetProfitLoss > 0
                    ? 'سود کل سبد دارایی شما (سبز 🟢):'
                    : totalAssetProfitLoss < 0
                    ? 'زیان/ضرر کل سبد دارایی شما (قرمز 🔴):'
                    : 'وضعیت کل: سربه‌سر (بدون سود یا زیان)'}
                </span>
              </div>

              <div className="text-left font-extrabold text-sm dir-ltr">
                <span>{totalAssetProfitLoss > 0 ? '+' : ''}{formatCurrency(totalAssetProfitLoss, currency)}</span>
                <span className="text-xs mr-1 opacity-90">({totalAssetReturnPct}٪)</span>
              </div>
            </div>
          </div>

          {/* List of Assets */}
          <div className="space-y-3">
            <h3 className="font-bold text-xs text-slate-300 flex items-center justify-between">
              <span>فهرست دارایی‌ها (سهام، ارز، تتر، زمین، طلا و ...)</span>
              <span className="text-slate-500">{assets.length} مورد</span>
            </h3>

            {assets.length === 0 ? (
              <div className="text-center py-10 text-slate-500 space-y-3">
                <Coins className="w-12 h-12 mx-auto opacity-30 text-emerald-500" />
                <p className="text-xs font-medium">هیچ دارایی در سبد شما ثبت نشده است.</p>
                <button
                  onClick={() => setShowAddAssetModal(true)}
                  className="px-4 py-2 rounded-xl bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 text-xs font-bold border border-emerald-500/30"
                >
                  + ثبت اولین دارایی (سهام، تتر، زمین و ...)
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {assets.map((asset) => {
                  const currentTotalValuation = asset.quantity * asset.currentUnitPrice;
                  const itemProfitLoss = currentTotalValuation - asset.totalPurchaseCost;
                  const itemReturnPct = asset.totalPurchaseCost > 0
                    ? ((itemProfitLoss / asset.totalPurchaseCost) * 100).toFixed(1)
                    : '0';

                  const isProfit = itemProfitLoss > 0;
                  const isLoss = itemProfitLoss < 0;

                  return (
                    <div
                      key={asset.id}
                      className={`p-4 rounded-3xl border space-y-3 transition-all ${
                        darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                      }`}
                    >
                      {/* Asset Header */}
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-extrabold text-sm text-slate-100">{asset.name}</h4>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-semibold border border-slate-700">
                              {getCategoryLabel(asset.category)}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            مقدار: <strong className="text-amber-400 font-bold">{asset.quantity.toLocaleString('fa-IR')} {asset.unit}</strong>
                          </p>
                        </div>

                        {/* Profit/Loss Badge (GREEN / RED) */}
                        <div className={`px-3 py-1.5 rounded-2xl border font-extrabold text-xs flex items-center gap-1.5 shadow-sm ${
                          isProfit
                            ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                            : isLoss
                            ? 'bg-rose-500/20 border-rose-500/40 text-rose-400'
                            : 'bg-slate-800 border-slate-700 text-slate-400'
                        }`}>
                          {isProfit ? (
                            <>
                              <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
                              <span>سود: +{formatCurrency(itemProfitLoss, currency)} ({itemReturnPct}٪)</span>
                            </>
                          ) : isLoss ? (
                            <>
                              <TrendingDown className="w-4 h-4 text-rose-400 shrink-0" />
                              <span>ضرر: {formatCurrency(itemProfitLoss, currency)} ({itemReturnPct}٪)</span>
                            </>
                          ) : (
                            <span>سربه‌سر (0)</span>
                          )}
                        </div>
                      </div>

                      {/* Financial Breakdown Table */}
                      <div className={`p-3 rounded-2xl border text-xs grid grid-cols-2 sm:grid-cols-4 gap-2 text-center ${
                        darkMode ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
                      }`}>
                        <div>
                          <span className="text-[10px] text-slate-400 block">قیمت خرید واحد:</span>
                          <span className="font-bold">{formatCurrency(asset.purchaseUnitPrice, currency)}</span>
                        </div>

                        <div className="border-r border-slate-800/60 pr-1">
                          <span className="text-[10px] text-slate-400 block">قیمت روز واحد:</span>
                          <span className="font-extrabold text-blue-400">{formatCurrency(asset.currentUnitPrice, currency)}</span>
                        </div>

                        <div className="border-r border-slate-800/60 pr-1">
                          <span className="text-[10px] text-slate-400 block">بهای خرید کل:</span>
                          <span className="font-bold text-slate-300">{formatCurrency(asset.totalPurchaseCost, currency)}</span>
                        </div>

                        <div className="border-r border-slate-800/60 pr-1">
                          <span className="text-[10px] text-emerald-400 block font-bold">ارزش روز کل:</span>
                          <span className="font-extrabold text-emerald-400">{formatCurrency(currentTotalValuation, currency)}</span>
                        </div>
                      </div>

                      {/* Inline Quick Price Update Form */}
                      {quickUpdateAssetId === asset.id ? (
                        <div className="p-3 bg-blue-600/10 border border-blue-500/30 rounded-2xl space-y-2 text-xs">
                          <label className="text-blue-400 font-bold block">به‌روزرسانی سریع قیمت روز (تومان):</label>
                          <div className="flex gap-2">
                            <input
                              type="number"
                              value={quickNewPriceInput}
                              onChange={(e) => setQuickNewPriceInput(e.target.value)}
                              placeholder={`قیمت جدید هر ${asset.unit}`}
                              className="flex-1 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-none"
                              autoFocus
                            />
                            <button
                              onClick={() => handleQuickPriceUpdate(asset.id)}
                              className="px-3 py-1.5 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-500"
                            >
                              ثبت قیمت
                            </button>
                            <button
                              onClick={() => setQuickUpdateAssetId(null)}
                              className="px-3 py-1.5 bg-slate-800 text-slate-400 rounded-xl hover:bg-slate-700"
                            >
                              انصراف
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between pt-1 border-t border-slate-800/40 text-xs">
                          <button
                            onClick={() => {
                              setQuickUpdateAssetId(asset.id);
                              setQuickNewPriceInput(asset.currentUnitPrice.toString());
                            }}
                            className="px-3 py-1.5 rounded-xl bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 border border-blue-500/30 font-bold flex items-center gap-1.5 transition-all text-[11px]"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>به‌روزرسانی قیمت روز</span>
                          </button>

                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => {
                                setEditingAsset(asset);
                                setAssetName(asset.name);
                                setAssetCategory(asset.category);
                                setAssetQuantity(asset.quantity.toString());
                                setAssetUnit(asset.unit);
                                setAssetPurchaseUnitPrice(asset.purchaseUnitPrice.toString());
                                setAssetCurrentUnitPrice(asset.currentUnitPrice.toString());
                                setAssetNotes(asset.notes || '');
                                setShowAddAssetModal(true);
                              }}
                              className="p-1.5 text-slate-400 hover:text-slate-200"
                              title="ویرایش"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>

                            <button
                              onClick={() => handleDeleteAsset(asset.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-400"
                              title="حذف"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: ADD / EDIT ASSET FORM                              */}
      {/* ========================================================= */}
      {showAddAssetModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className={`w-full max-w-md p-5 rounded-3xl border shadow-2xl space-y-4 ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-800">
              <h3 className="font-extrabold text-sm flex items-center gap-2 text-emerald-400">
                <Building2 className="w-4 h-4" />
                <span>{editingAsset ? 'ویرایش دارایی' : 'افزودن دارایی جدید (سهام، تتر، زمین و ...)'}</span>
              </h3>
              <button
                onClick={() => setShowAddAssetModal(false)}
                className="p-1 rounded-xl text-slate-400 hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssetFormSubmit} className="space-y-3 text-xs">
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">دسته‌بندی دارایی:</label>
                <select
                  value={assetCategory}
                  onChange={(e) => setAssetCategory(e.target.value as AssetCategory)}
                  className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
                  }`}
                >
                  <option value="stock">📈 سهام و بورس</option>
                  <option value="crypto">🪙 تتر و رمزارز</option>
                  <option value="currency">💵 ارز (دلار/یورو)</option>
                  <option value="gold">🥇 طلا و سکه</option>
                  <option value="real_estate">🏙️ زمین و ملک</option>
                  <option value="other">📦 سایر دارایی‌ها</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] text-slate-400 block mb-1">نام دارایی / نماد:</label>
                <input
                  type="text"
                  value={assetName}
                  onChange={(e) => setAssetName(e.target.value)}
                  placeholder="مثلاً: سهام فولاد، تتر، زمین دماوند، طلا ۱۸ عیار"
                  className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
                  }`}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">تعداد / مقدار:</label>
                  <input
                    type="number"
                    step="any"
                    value={assetQuantity}
                    onChange={(e) => setAssetQuantity(e.target.value)}
                    placeholder="مثلاً ۱۰۰۰ یا ۱۰"
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none font-bold ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
                    }`}
                    required
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">واحد سنجش:</label>
                  <input
                    type="text"
                    value={assetUnit}
                    onChange={(e) => setAssetUnit(e.target.value)}
                    placeholder="سهم / گرم / تتر / متر مربع"
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">قیمت خرید هر واحد (تومان):</label>
                  <input
                    type="number"
                    value={assetPurchaseUnitPrice}
                    onChange={(e) => setAssetPurchaseUnitPrice(e.target.value)}
                    placeholder="قیمت اولیه خرید"
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none font-bold ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
                    }`}
                    required
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">قیمت روز هر واحد (تومان):</label>
                  <input
                    type="number"
                    value={assetCurrentUnitPrice}
                    onChange={(e) => setAssetCurrentUnitPrice(e.target.value)}
                    placeholder="قیمت فعلی بازار"
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none font-bold ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-emerald-400' : 'bg-slate-100 border-slate-200 text-emerald-600'
                    }`}
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-md transition-all mt-2"
              >
                {editingAsset ? 'ذخیره تغییرات' : 'افزودن به سبد دارایی‌ها'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: SMS & TEXT REPORT SHARE                            */}
      {/* ========================================================= */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className={`w-full max-w-md p-5 rounded-3xl border shadow-2xl space-y-4 ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-800">
              <h3 className="font-extrabold text-sm flex items-center gap-2 text-emerald-400">
                <MessageSquare className="w-5 h-5" />
                <span>ارسال و اشتراک‌گذاری گزارش مالی</span>
              </h3>
              <button
                onClick={() => setShowShareModal(false)}
                className="p-1 rounded-xl text-slate-400 hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Live Text Preview Box */}
            <div className="space-y-1.5 text-xs">
              <label className="text-[10px] text-slate-400 block font-bold">پیش‌نمایش متن پیامک گزارش:</label>
              <div className={`p-3 rounded-2xl border text-[11px] leading-relaxed font-mono dir-rtl whitespace-pre-wrap max-h-48 overflow-y-auto ${
                darkMode ? 'bg-slate-950 border-slate-800 text-slate-200' : 'bg-slate-100 border-slate-200 text-slate-800'
              }`}>
                {generateFormattedReportText()}
              </div>
            </div>

            {/* Recipient Phone Number Input */}
            <div className="space-y-1.5 text-xs">
              <label className="text-[10px] text-slate-400 block font-bold">شماره همراه گیرنده (اختیاری):</label>
              <input
                type="tel"
                value={recipientPhone}
                onChange={(e) => setRecipientPhone(e.target.value)}
                placeholder="مثلاً: 09123456789"
                className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none font-mono dir-ltr ${
                  darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
                }`}
              />
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 pt-1">
              <button
                onClick={handleSendSMS}
                className="w-full py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-md transition-all flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                <span>ارسال مستقیم با پیامک گوشی (SMS)</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleNativeShare}
                  className="py-2.5 rounded-2xl bg-blue-600/20 border border-blue-500/30 text-blue-400 hover:bg-blue-600/30 font-bold text-xs transition-all flex items-center justify-center gap-1.5"
                >
                  <Share2 className="w-4 h-4" />
                  <span>اشتراک در شبکه اجتماعی</span>
                </button>

                <button
                  onClick={handleCopyReportText}
                  className="py-2.5 rounded-2xl bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700 font-bold text-xs transition-all flex items-center justify-center gap-1.5"
                >
                  {copiedSuccess ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span className="text-emerald-400">کپی شد!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>کپی متن گزارش</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
