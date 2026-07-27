import React, { useState, useEffect } from 'react';
import {
  Users,
  FolderOpen,
  Plus,
  Search,
  Receipt,
  CheckCircle2,
  Share2,
  Printer,
  Trash2,
  ArrowUpRight,
  ArrowDownLeft,
  FileText,
  X,
  Calendar,
  Send,
  AlertCircle,
  Calculator,
  Percent,
  Coins,
  TrendingUp,
  Clock,
  DollarSign,
  MessageSquare
} from 'lucide-react';
import { Transaction, PersonBalance, CurrencyType, InstallmentDeal, InterestAccount } from '../types';
import {
  calculatePersonBalances,
  formatCurrency,
  loadInstallmentDeals,
  saveInstallmentDeals,
  loadInterestAccounts,
  saveInterestAccounts,
  calculateAccruedProfit
} from '../lib/db';

interface DebtsViewProps {
  transactions: Transaction[];
  onAddSettlement: (person: string, amount: number) => void;
  onAddManualTransaction?: (tx: Omit<Transaction, 'id' | 'createdAt'>) => void;
  onDeleteTransaction?: (id: string) => void;
  darkMode: boolean;
  currency: CurrencyType;
}

export const DebtsView: React.FC<DebtsViewProps> = ({
  transactions,
  onAddSettlement,
  onAddManualTransaction,
  onDeleteTransaction,
  darkMode,
  currency
}) => {
  // Main view switcher: 'dossiers' vs 'installments' vs 'interest'
  const [activeTab, setActiveTab] = useState<'dossiers' | 'installments' | 'interest'>('dossiers');

  const [filterType, setFilterType] = useState<'all' | 'credits' | 'debts' | 'settled'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Modal states
  const [selectedPersonDossier, setSelectedPersonDossier] = useState<string | null>(null);
  const [settlePerson, setSettlePerson] = useState<PersonBalance | null>(null);
  const [settleAmountInput, setSettleAmountInput] = useState('');
  const [copiedShareMsg, setCopiedShareMsg] = useState<string | null>(null);

  // New person creation modal
  const [showAddPersonModal, setShowAddPersonModal] = useState(false);
  const [newPersonName, setNewPersonName] = useState('');

  // Quick transaction entry inside dossier
  const [dossierTxType, setDossierTxType] = useState<'lend' | 'borrow' | 'settlement'>('lend');
  const [dossierAmount, setDossierAmount] = useState('');
  const [dossierDesc, setDossierDesc] = useState('');
  const [dossierDate, setDossierDate] = useState(new Date().toISOString().split('T')[0]);

  // Installment deals state
  const [installmentDeals, setInstallmentDeals] = useState<InstallmentDeal[]>([]);
  
  // New Installment Deal Form State
  const [dealType, setDealType] = useState<'purchase' | 'sale' | 'loan_given' | 'loan_taken'>('purchase');
  const [dealPerson, setDealPerson] = useState('');
  const [dealTitle, setDealTitle] = useState('');
  const [principalAmountInput, setPrincipalAmountInput] = useState('');
  const [interestMode, setInterestMode] = useState<'amount' | 'percent'>('amount');
  const [profitInput, setProfitInput] = useState(''); // e.g. 2000000 or 20%
  const [installmentsCountInput, setInstallmentsCountInput] = useState('10');
  const [dealStartDate, setDealStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [dealDesc, setDealDesc] = useState('');

  // Interest-bearing accounts state
  const [interestAccounts, setInterestAccounts] = useState<InterestAccount[]>([]);
  const [showAddInterestModal, setShowAddInterestModal] = useState(false);
  const [interestTitle, setInterestTitle] = useState('');
  const [interestPerson, setInterestPerson] = useState('');
  const [interestAccountType, setInterestAccountType] = useState<'earning_profit' | 'paying_profit'>('earning_profit');
  const [interestPrincipal, setInterestPrincipal] = useState('');
  const [interestAnnualRate, setInterestAnnualRate] = useState('20');
  const [interestStartDate, setInterestStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [interestDesc, setInterestDesc] = useState('');

  // Load installment deals and interest accounts on mount
  useEffect(() => {
    setInstallmentDeals(loadInstallmentDeals());
    setInterestAccounts(loadInterestAccounts());
  }, []);

  // Handle create new interest account
  const handleCreateInterestAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!interestTitle.trim()) {
      alert('لطفاً عنوان حساب را وارد کنید.');
      return;
    }
    const principal = parseFloat(interestPrincipal) || 0;
    const rate = parseFloat(interestAnnualRate) || 0;
    if (principal <= 0 || rate <= 0) {
      alert('لطفاً مبلغ اصل و درصد سود معتبری وارد کنید.');
      return;
    }

    const newAcc: InterestAccount = {
      id: 'int_acc_' + Date.now(),
      title: interestTitle.trim(),
      person: interestPerson.trim() || undefined,
      accountType: interestAccountType,
      principalAmount: principal,
      annualRatePercent: rate,
      startDate: interestStartDate,
      description: interestDesc.trim() || undefined,
      createdAt: Date.now()
    };

    const updated = [newAcc, ...interestAccounts];
    setInterestAccounts(updated);
    saveInterestAccounts(updated);

    setShowAddInterestModal(false);
    setInterestTitle('');
    setInterestPerson('');
    setInterestPrincipal('');
    setInterestAnnualRate('20');
    setInterestDesc('');
    setCopiedShareMsg(`حساب سودده/سودگیر «${newAcc.title}» با نرخ سود سالانه ${rate}٪ ثبت شد. ✅`);
    setTimeout(() => setCopiedShareMsg(null), 5000);
  };

  // Settle or Register Accrued Profit into Ledger Transactions
  const handleRegisterAccruedProfit = (account: InterestAccount) => {
    const { accruedProfit, elapsedDays } = calculateAccruedProfit(account);
    if (accruedProfit <= 0) {
      alert('هنوز سودی برای این حساب در این بازه زمانی تعلق نگرفته است.');
      return;
    }

    if (onAddManualTransaction) {
      const isEarning = account.accountType === 'earning_profit';
      const txType = isEarning ? 'income' : 'expense';
      const categoryName = isEarning ? 'درآمد حاصل از سود' : 'هزینه سود و بهره';

      onAddManualTransaction({
        type: txType,
        amount: accruedProfit,
        category: categoryName,
        person: account.person || account.title,
        description: `دریافت/پرداخت سود حساب ${account.title} (${elapsedDays} روز با نرخ ${account.annualRatePercent}٪)`,
        date: new Date().toISOString().split('T')[0]
      });

      setCopiedShareMsg(`مبلغ ${accruedProfit.toLocaleString('fa-IR')} تومان سود حساب ${account.title} به دفتر حساب اضافه شد. 💰`);
      setTimeout(() => setCopiedShareMsg(null), 5000);
    }
  };

  // Delete interest account
  const handleDeleteInterestAccount = (id: string) => {
    if (confirm('آیا از حذف این حساب سودده/سودگیر مطمئن هستید؟')) {
      const updated = interestAccounts.filter((a) => a.id !== id);
      setInterestAccounts(updated);
      saveInterestAccounts(updated);
    }
  };

  const personBalances = calculatePersonBalances(transactions);

  // Calculate global totals
  let totalCredits = 0; // Total owed to me
  let totalDebts = 0;   // Total I owe
  personBalances.forEach((p) => {
    if (p.netBalance > 0) totalCredits += p.netBalance;
    if (p.netBalance < 0) totalDebts += Math.abs(p.netBalance);
  });

  // Calculate live installment values for form
  const parsedPrincipal = parseInt(principalAmountInput, 10) || 0;
  const parsedCount = parseInt(installmentsCountInput, 10) || 1;
  const parsedProfitVal = parseFloat(profitInput) || 0;

  let calculatedProfit = 0;
  if (interestMode === 'percent') {
    calculatedProfit = Math.round((parsedPrincipal * parsedProfitVal) / 100);
  } else {
    calculatedProfit = parsedProfitVal;
  }

  const calculatedTotal = parsedPrincipal + calculatedProfit;
  const calculatedInstallmentAmount = Math.round(calculatedTotal / Math.max(1, parsedCount));

  // Handle create new installment deal
  const handleCreateInstallmentDeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dealPerson.trim() || !dealTitle.trim()) {
      alert('لطفاً طرف حساب و عنوان معامله را وارد کنید.');
      return;
    }
    if (parsedPrincipal <= 0) {
      alert('لطفاً مبلغ اصل معتبری وارد کنید.');
      return;
    }

    const newDeal: InstallmentDeal = {
      id: 'deal_' + Date.now(),
      title: dealTitle.trim(),
      person: dealPerson.trim(),
      dealType,
      principalAmount: parsedPrincipal,
      profitAmount: calculatedProfit,
      totalAmount: calculatedTotal,
      installmentsCount: parsedCount,
      installmentAmount: calculatedInstallmentAmount,
      paidInstallmentsCount: 0,
      startDate: dealStartDate,
      description: dealDesc.trim() || `معامله قسطی: ${dealTitle} (سود: ${calculatedProfit.toLocaleString('fa-IR')} تومان)`,
      createdAt: Date.now()
    };

    const updatedDeals = [newDeal, ...installmentDeals];
    setInstallmentDeals(updatedDeals);
    saveInstallmentDeals(updatedDeals);

    // Record initial ledger transaction so it immediately affects person's balance!
    if (onAddManualTransaction) {
      const isMine = dealType === 'purchase' || dealType === 'loan_taken';
      const txType = isMine ? 'borrow' : 'lend';
      const categoryName = dealType === 'purchase' ? 'خرید قسطی' : dealType === 'sale' ? 'فروش قسطی' : 'سود و بهره وام';

      onAddManualTransaction({
        type: txType,
        amount: calculatedTotal,
        principalAmount: parsedPrincipal,
        profitAmount: calculatedProfit,
        installmentsCount: parsedCount,
        category: categoryName,
        person: dealPerson.trim(),
        description: `معامله قسطی (${dealTitle}) - اصل: ${parsedPrincipal.toLocaleString('fa-IR')} تومان | سود: ${calculatedProfit.toLocaleString('fa-IR')} تومان`,
        date: dealStartDate
      });
    }

    // Reset Form
    setDealTitle('');
    setPrincipalAmountInput('');
    setProfitInput('');
    setDealDesc('');
    setCopiedShareMsg(`معامله قسطی «${dealTitle}» با سود ${calculatedProfit.toLocaleString('fa-IR')} تومان ثبت شد. ✅`);
    setTimeout(() => setCopiedShareMsg(null), 5000);
  };

  // Pay single installment
  const handlePayInstallment = (deal: InstallmentDeal) => {
    if (deal.paidInstallmentsCount >= deal.installmentsCount) {
      alert('تمام اقساط این معامله قبلاً تسویه شده است.');
      return;
    }

    const updated = installmentDeals.map((d) => {
      if (d.id === deal.id) {
        return {
          ...d,
          paidInstallmentsCount: d.paidInstallmentsCount + 1
        };
      }
      return d;
    });

    setInstallmentDeals(updated);
    saveInstallmentDeals(updated);

    // Add settlement transaction in ledger
    if (onAddManualTransaction) {
      onAddManualTransaction({
        type: 'settlement',
        amount: deal.installmentAmount,
        category: 'پرداخت قسط',
        person: deal.person,
        description: `پرداخت قسط ${deal.paidInstallmentsCount + 1} از ${deal.installmentsCount} بابت ${deal.title}`,
        date: new Date().toISOString().split('T')[0]
      });
    }

    setCopiedShareMsg(`قسط ${deal.paidInstallmentsCount + 1} به مبلغ ${deal.installmentAmount.toLocaleString('fa-IR')} تومان برای ${deal.person} ثبت شد. ✅`);
    setTimeout(() => setCopiedShareMsg(null), 4000);
  };

  // Delete Deal
  const handleDeleteDeal = (dealId: string) => {
    if (confirm('آیا از حذف این پرونده قسطی اطمینان دارید؟')) {
      const updated = installmentDeals.filter((d) => d.id !== dealId);
      setInstallmentDeals(updated);
      saveInstallmentDeals(updated);
    }
  };

  // Filter persons
  const filteredPersons = personBalances.filter((item) => {
    const matchesSearch = item.person.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;

    if (filterType === 'credits') return item.netBalance > 0;
    if (filterType === 'debts') return item.netBalance < 0;
    if (filterType === 'settled') return item.netBalance === 0;
    return true;
  });

  // Handle Settlement
  const handleSettleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlePerson) return;
    const amount = parseInt(settleAmountInput, 10);
    if (isNaN(amount) || amount <= 0) {
      alert('لطفاً مبلغ معتبری وارد کنید.');
      return;
    }

    onAddSettlement(settlePerson.person, amount);
    setSettlePerson(null);
    setSettleAmountInput('');
    setCopiedShareMsg(`تسویه‌حساب به مبلغ ${amount.toLocaleString('fa-IR')} تومان با ${settlePerson.person} ثبت شد.`);
    setTimeout(() => setCopiedShareMsg(null), 4000);
  };

  // Add transaction inside person dossier
  const handleAddTxToDossier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPersonDossier) return;
    const amount = parseInt(dossierAmount, 10);
    if (isNaN(amount) || amount <= 0) {
      alert('لطفاً مبلغ معتبری وارد کنید.');
      return;
    }

    if (onAddManualTransaction) {
      const categoryMap = {
        lend: 'قرض و طلب',
        borrow: 'بدهکاری',
        settlement: 'تسویه حساب'
      };

      const descDefault = dossierTxType === 'lend'
        ? `قرض داده شده به ${selectedPersonDossier}`
        : dossierTxType === 'borrow'
        ? `قرض گرفته شده از ${selectedPersonDossier}`
        : `تسویه حساب با ${selectedPersonDossier}`;

      onAddManualTransaction({
        type: dossierTxType,
        amount,
        category: categoryMap[dossierTxType],
        person: selectedPersonDossier,
        description: dossierDesc.trim() || descDefault,
        date: dossierDate || new Date().toISOString().split('T')[0]
      });

      setDossierAmount('');
      setDossierDesc('');
      setCopiedShareMsg(`سند جدید در پرونده ${selectedPersonDossier} با موفقیت ثبت شد. ✅`);
      setTimeout(() => setCopiedShareMsg(null), 4000);
    }
  };

  // Telegram Summary text
  const generateTelegramStatementText = (personName: string) => {
    const personTxs = transactions.filter((t) => t.person?.trim() === personName.trim());
    const balanceInfo = personBalances.find((p) => p.person === personName);

    const netBal = balanceInfo ? balanceInfo.netBalance : 0;
    const formattedNet = formatCurrency(Math.abs(netBal), currency);

    let text = `📋 **صورت‌حساب پرونده مالی: ${personName}**\n`;
    text += `تاریخ تنظیم: ${new Date().toLocaleDateString('fa-IR')}\n`;
    text += `────────────────────\n`;

    personTxs.slice(0, 10).forEach((t, i) => {
      const typeLabel = t.type === 'lend' ? 'طلب (+)' : t.type === 'borrow' ? 'بدهی (-)' : 'تسویه (✓)';
      const amtStr = formatCurrency(t.amount, currency);
      text += `${i + 1}. [${t.date}] ${typeLabel}: ${amtStr}\n   شرح: ${t.description || 'بدون توضیح'}\n`;
    });

    text += `────────────────────\n`;
    if (netBal > 0) {
      text += `💰 **مانده نهایی (طلبکاری من): ${formattedNet}**\n`;
      text += `لطفاً نسبت به تسویه حساب اقدام فرمایید. با تشکر!🌸`;
    } else if (netBal < 0) {
      text += `💸 **مانده نهایی (بدهکاری من): ${formattedNet}**\n`;
      text += `مبلغ فوق بدهکار هستم و به‌زودی پرداخت خواهد شد. با تشکر!🌸`;
    } else {
      text += `✅ **وضعیت حساب: تسویه کامل (صفر)**`;
    }

    return text;
  };

  const handleShareTelegramStatement = (personName: string) => {
    const text = generateTelegramStatementText(personName);
    const encoded = encodeURIComponent(text);
    const tgUrl = `https://t.me/share/url?url=&text=${encoded}`;
    window.open(tgUrl, '_blank');
  };

  const handleSendSMSStatement = (personName: string) => {
    const text = generateTelegramStatementText(personName);
    const smsUrl = `sms:?body=${encodeURIComponent(text)}`;
    window.open(smsUrl, '_self');
  };

  // Printable Ledger Window
  const handlePrintDossier = (personName: string) => {
    const text = generateTelegramStatementText(personName);
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <html dir="rtl" lang="fa">
          <head>
            <title>پرونده مالی ${personName}</title>
            <style>
              body { font-family: Tahoma, Arial, sans-serif; padding: 30px; line-height: 1.8; background: #fff; color: #000; }
              h2 { border-bottom: 2px solid #333; padding-bottom: 10px; }
              pre { font-family: inherit; font-size: 14px; white-space: pre-wrap; background: #f8f9fa; padding: 20px; border-radius: 8px; border: 1px solid #ddd; }
              button { background: #2563eb; color: white; border: none; padding: 10px 20px; font-weight: bold; border-radius: 6px; cursor: pointer; }
            </style>
          </head>
          <body>
            <h2>📋 صورت‌حساب پرونده مالی: ${personName}</h2>
            <button onclick="window.print()">پرینت / ذخیره PDF</button>
            <br/><br/>
            <pre>${text}</pre>
          </body>
        </html>
      `);
      printWindow.document.close();
    }
  };

  // Create new profile manually
  const handleCreateNewPersonProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPersonName.trim()) return;
    const name = newPersonName.trim();
    setShowAddPersonModal(false);
    setNewPersonName('');
    setSelectedPersonDossier(name);
  };

  // Get active selected dossier info
  const selectedPersonTxs = selectedPersonDossier
    ? transactions.filter((t) => t.person?.trim() === selectedPersonDossier.trim())
    : [];

  const selectedPersonInfo = selectedPersonDossier
    ? personBalances.find((p) => p.person === selectedPersonDossier) || {
        person: selectedPersonDossier,
        netBalance: 0,
        lendTotal: 0,
        borrowTotal: 0,
        lastDate: '-'
      }
    : null;

  return (
    <div className={`p-4 space-y-4 overflow-y-auto h-full ${darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-800'}`}>
      
      {/* Header Info */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-amber-500" />
            پرونده اشخاص، اقساط و سود وام
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            صورت‌حساب مالی، محاسبه‌گر اقساط و مدیریت سود/بهره معاملات
          </p>
        </div>

        {activeTab === 'dossiers' && (
          <button
            onClick={() => setShowAddPersonModal(true)}
            className="px-3 py-2 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md transition-all shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>پرونده جدید</span>
          </button>
        )}

        {activeTab === 'interest' && (
          <button
            onClick={() => setShowAddInterestModal(true)}
            className="px-3 py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md transition-all shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>حساب سود جدید</span>
          </button>
        )}
      </div>

      {/* Main Feature Tabs (Dossiers vs Installments vs Interest Accounts) */}
      <div className={`p-1 rounded-2xl flex items-center border text-xs font-bold gap-1 ${
        darkMode ? 'bg-slate-900 border-slate-800' : 'bg-slate-200/80 border-slate-300'
      }`}>
        <button
          onClick={() => setActiveTab('dossiers')}
          className={`flex-1 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'dossiers'
              ? 'bg-amber-500 text-slate-950 shadow-md font-extrabold'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <FolderOpen className="w-4 h-4" />
          <span>پرونده اشخاص ({personBalances.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('installments')}
          className={`flex-1 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'installments'
              ? 'bg-amber-500 text-slate-950 shadow-md font-extrabold'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Calculator className="w-4 h-4" />
          <span>اقساط ({installmentDeals.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('interest')}
          className={`flex-1 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'interest'
              ? 'bg-emerald-500 text-slate-950 shadow-md font-extrabold'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Percent className="w-4 h-4" />
          <span>حساب‌های سودده ({interestAccounts.length})</span>
        </button>
      </div>

      {/* Alert Banner */}
      {copiedShareMsg && (
        <div className="p-3 bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 text-xs rounded-2xl animate-fade-in flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{copiedShareMsg}</span>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 1: PERSON DOSSIERS & BALANCES                         */}
      {/* ========================================================= */}
      {activeTab === 'dossiers' && (
        <>
          {/* Stats Summary Cards */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className={`p-3.5 rounded-3xl border flex items-center justify-between ${
              darkMode ? 'bg-slate-900 border-amber-500/20' : 'bg-white border-amber-200'
            }`}>
              <div>
                <span className="text-slate-400 text-[11px] block">مجموع طلب‌ها (طلبکارم)</span>
                <span className="font-extrabold text-amber-500 text-sm">
                  {formatCurrency(totalCredits, currency)}
                </span>
              </div>
              <div className="w-9 h-9 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
                <ArrowUpRight className="w-5 h-5" />
              </div>
            </div>

            <div className={`p-3.5 rounded-3xl border flex items-center justify-between ${
              darkMode ? 'bg-slate-900 border-indigo-500/20' : 'bg-white border-indigo-200'
            }`}>
              <div>
                <span className="text-slate-400 text-[11px] block">مجموع بدهی‌ها (بدهکارم)</span>
                <span className="font-extrabold text-indigo-500 text-sm">
                  {formatCurrency(totalDebts, currency)}
                </span>
              </div>
              <div className="w-9 h-9 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
                <ArrowDownLeft className="w-5 h-5" />
              </div>
            </div>
          </div>

      {/* Search & Filter Controls */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 absolute right-3.5 top-3 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجوی نام شخص یا پرونده..."
            className={`w-full pr-10 pl-4 py-2.5 rounded-2xl border text-xs focus:outline-none ${
              darkMode ? 'bg-slate-900 border-slate-800 text-white placeholder-slate-500' : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400'
            }`}
          />
        </div>

        {/* Filter Tabs */}
        <div className={`p-1 rounded-2xl flex items-center justify-around border text-[11px] font-semibold ${
          darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <button
            onClick={() => setFilterType('all')}
            className={`flex-1 py-1.5 rounded-xl transition-all ${
              filterType === 'all' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            همه پرونده‌ها
          </button>
          <button
            onClick={() => setFilterType('credits')}
            className={`flex-1 py-1.5 rounded-xl transition-all ${
              filterType === 'credits' ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            طلبکاری‌ها
          </button>
          <button
            onClick={() => setFilterType('debts')}
            className={`flex-1 py-1.5 rounded-xl transition-all ${
              filterType === 'debts' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            بدهکاری‌ها
          </button>
          <button
            onClick={() => setFilterType('settled')}
            className={`flex-1 py-1.5 rounded-xl transition-all ${
              filterType === 'settled' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            تسویه‌شده
          </button>
        </div>
      </div>

      {/* Person Profile Cards List */}
      {filteredPersons.length === 0 ? (
        <div className="text-center py-10 text-slate-400 space-y-3">
          <Users className="w-12 h-12 mx-auto opacity-30" />
          <p className="text-xs font-medium">هیچ پرونده‌ای مطابق جستجو یافت نشد.</p>
          <button
            onClick={() => setShowAddPersonModal(true)}
            className="px-4 py-2 rounded-xl bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 text-xs font-bold border border-amber-500/30"
          >
            + ایجاد پرونده جدید برای شخص
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredPersons.map((item, idx) => {
            const isCredit = item.netBalance > 0;
            const isDebt = item.netBalance < 0;
            const isSettled = item.netBalance === 0;

            const personTxsCount = transactions.filter((t) => t.person?.trim() === item.person.trim()).length;

            return (
              <div
                key={idx}
                className={`p-4 rounded-3xl border transition-all space-y-3 ${
                  darkMode ? 'bg-slate-900 border-slate-800 hover:border-slate-700' : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-sm shrink-0 shadow-inner ${
                      isCredit
                        ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                        : isDebt
                        ? 'bg-indigo-500/10 text-indigo-500 border border-indigo-500/20'
                        : 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                    }`}>
                      {item.person.slice(0, 2)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-sm text-slate-100">{item.person}</h3>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                          isCredit
                            ? 'bg-amber-500/20 text-amber-400'
                            : isDebt
                            ? 'bg-indigo-500/20 text-indigo-400'
                            : 'bg-emerald-500/20 text-emerald-400'
                        }`}>
                          {isCredit ? 'طلبکار' : isDebt ? 'بدهکار' : 'تسویه کامل'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {personTxsCount} سند در پرونده • آخرین فعالیت: {item.lastDate}
                      </p>
                    </div>
                  </div>

                  <div className="text-left">
                    <div className={`font-extrabold text-base ${
                      isCredit ? 'text-amber-500' : isDebt ? 'text-indigo-500' : 'text-emerald-500'
                    }`}>
                      {isSettled ? 'صفر (تسویه)' : formatCurrency(Math.abs(item.netBalance), currency)}
                    </div>
                  </div>
                </div>

                {/* Quick Action Buttons */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-800/40 text-xs gap-2">
                  <button
                    onClick={() => setSelectedPersonDossier(item.person)}
                    className="px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 font-bold flex items-center gap-1.5 transition-all"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>📁 مشاهده پرونده کامل</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleShareTelegramStatement(item.person)}
                      title="ارسال صورت‌حساب به تلگرام"
                      className={`p-2 rounded-xl border transition-colors ${
                        darkMode ? 'bg-slate-800 border-slate-700 text-blue-400 hover:bg-slate-700' : 'bg-slate-100 border-slate-200 text-blue-600 hover:bg-slate-200'
                      }`}
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>

                    {!isSettled && (
                      <button
                        onClick={() => {
                          setSettlePerson(item);
                          setSettleAmountInput(Math.abs(item.netBalance).toString());
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1 shadow-sm transition-all text-[11px]"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>تسویه</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* ========================================================= */}
      {/* TAB 2: INSTALLMENTS & INTEREST CALCULATOR & DEALS         */}
      {/* ========================================================= */}
      {activeTab === 'installments' && (
        <div className="space-y-4 animate-fade-in">
          {/* Real-time Installment & Profit Calculator Card */}
          <div className={`p-4.5 rounded-3xl border space-y-3.5 ${
            darkMode ? 'bg-slate-900 border-amber-500/30' : 'bg-white border-amber-200'
          }`}>
            <div className="flex items-center justify-between border-b pb-2.5 border-amber-500/20">
              <h3 className="font-extrabold text-sm flex items-center gap-2 text-amber-500">
                <Calculator className="w-4 h-4" />
                محاسبه‌گر پیشرفته سود، بهره و اقساط
              </h3>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 font-bold border border-amber-500/20">
                محاسبه خودکار و دقیق
              </span>
            </div>

            <form onSubmit={handleCreateInstallmentDeal} className="space-y-3 text-xs">
              {/* Deal Type Selection */}
              <div>
                <label className="text-[11px] font-semibold text-slate-400 block mb-1.5">نوع معامله قسطی یا وام:</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDealType('purchase')}
                    className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all flex items-center justify-center gap-1 ${
                      dealType === 'purchase' ? 'bg-amber-500 text-slate-950 border-amber-400 font-extrabold' : 'bg-slate-800 border-slate-700 text-slate-300'
                    }`}
                  >
                    🛒 خرید قسطی
                  </button>
                  <button
                    type="button"
                    onClick={() => setDealType('sale')}
                    className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all flex items-center justify-center gap-1 ${
                      dealType === 'sale' ? 'bg-emerald-600 text-white border-emerald-500 font-extrabold' : 'bg-slate-800 border-slate-700 text-slate-300'
                    }`}
                  >
                    🏷️ فروش قسطی
                  </button>
                  <button
                    type="button"
                    onClick={() => setDealType('loan_given')}
                    className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all flex items-center justify-center gap-1 ${
                      dealType === 'loan_given' ? 'bg-blue-600 text-white border-blue-500 font-extrabold' : 'bg-slate-800 border-slate-700 text-slate-300'
                    }`}
                  >
                    💸 وام/قرض با سود
                  </button>
                  <button
                    type="button"
                    onClick={() => setDealType('loan_taken')}
                    className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all flex items-center justify-center gap-1 ${
                      dealType === 'loan_taken' ? 'bg-indigo-600 text-white border-indigo-500 font-extrabold' : 'bg-slate-800 border-slate-700 text-slate-300'
                    }`}
                  >
                    🏦 وام/بهره دریافتی
                  </button>
                </div>
              </div>

              {/* Counterparty & Title */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">طرف حساب / شخص / فروشگاه:</label>
                  <input
                    type="text"
                    value={dealPerson}
                    onChange={(e) => setDealPerson(e.target.value)}
                    placeholder="مثلاً: علی رضایی یا فروشگاه پایتخت"
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
                    }`}
                    required
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">عنوان معامله / کالای قسطی:</label>
                  <input
                    type="text"
                    value={dealTitle}
                    onChange={(e) => setDealTitle(e.target.value)}
                    placeholder="مثلاً: گوشی آیفون ۱۵ یا وام ۱۰ میلیونی"
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
                    }`}
                    required
                  />
                </div>
              </div>

              {/* Amount, Interest Mode & Rate, Count */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">مبلغ اصل (بدون سود) - تومان:</label>
                  <input
                    type="number"
                    value={principalAmountInput}
                    onChange={(e) => setPrincipalAmountInput(e.target.value)}
                    placeholder="مثلاً ۱۰۰۰۰۰۰۰"
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none font-bold ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
                    }`}
                    required
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10px] text-slate-400">سود / بهره معامله:</label>
                    <div className="flex items-center gap-1 text-[10px]">
                      <button
                        type="button"
                        onClick={() => setInterestMode('amount')}
                        className={`px-1.5 py-0.5 rounded font-bold ${
                          interestMode === 'amount' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
                        }`}
                      >
                        تومان
                      </button>
                      <button
                        type="button"
                        onClick={() => setInterestMode('percent')}
                        className={`px-1.5 py-0.5 rounded font-bold ${
                          interestMode === 'percent' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
                        }`}
                      >
                        درصد %
                      </button>
                    </div>
                  </div>
                  <input
                    type="number"
                    value={profitInput}
                    onChange={(e) => setProfitInput(e.target.value)}
                    placeholder={interestMode === 'percent' ? 'مثلاً ۲۰' : 'مثلاً ۲۰۰۰۰۰۰'}
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none font-bold ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-amber-400' : 'bg-slate-100 border-slate-200 text-amber-600'
                    }`}
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">تعداد اقساط:</label>
                  <input
                    type="number"
                    value={installmentsCountInput}
                    onChange={(e) => setInstallmentsCountInput(e.target.value)}
                    placeholder="۱۰"
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
                    }`}
                    min="1"
                    required
                  />
                </div>
              </div>

              {/* LIVE CALCULATED BREAKDOWN CARD (شفاف‌سازی سود و بهره) */}
              {parsedPrincipal > 0 && (
                <div className={`p-3.5 rounded-2xl border space-y-2 text-xs transition-all ${
                  darkMode ? 'bg-slate-950/70 border-amber-500/30' : 'bg-amber-50/80 border-amber-200'
                }`}>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">اصل سرمایه:</span>
                    <span className="font-bold">{formatCurrency(parsedPrincipal, currency)}</span>
                  </div>

                  <div className="flex items-center justify-between text-xs py-1 border-y border-slate-800/40">
                    <span className="font-bold text-amber-400 flex items-center gap-1">
                      <TrendingUp className="w-3.5 h-3.5" />
                      سود / بهره مشخص شده:
                    </span>
                    <span className="font-extrabold text-amber-400 text-sm">
                      {formatCurrency(calculatedProfit, currency)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-200">مبلغ کل معامله (اصل + سود):</span>
                    <span className="font-extrabold text-blue-400 text-sm">
                      {formatCurrency(calculatedTotal, currency)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] pt-1 text-slate-400">
                    <span>مبلغ هر قسط ({parsedCount} قسط):</span>
                    <span className="font-bold text-emerald-400">
                      {formatCurrency(calculatedInstallmentAmount, currency)}
                    </span>
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs shadow-md transition-all flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>ثبت معامله قسطی و ایجاد پرونده و اسناد</span>
              </button>
            </form>
          </div>

          {/* ACTIVE INSTALLMENT DEALS LIST */}
          <div className="space-y-3">
            <h3 className="font-bold text-xs flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-300">
                <Clock className="w-4 h-4 text-amber-500" />
                فهرست معاملات قسطی و پرونده‌های سود وام ({installmentDeals.length} پرونده)
              </span>
            </h3>

            {installmentDeals.length === 0 ? (
              <div className="text-center py-8 text-slate-500 space-y-2">
                <Coins className="w-10 h-10 mx-auto opacity-30 text-amber-500" />
                <p className="text-xs">هنوز هیچ معامله قسطی یا وام سودداری ثبت نشده است.</p>
                <p className="text-[11px] text-slate-600">از فرم بالا می‌توانید خرید/فروش قسطی یا وام جدید ثبت کنید.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {installmentDeals.map((deal) => {
                  const isFinished = deal.paidInstallmentsCount >= deal.installmentsCount;
                  const progressPct = Math.round((deal.paidInstallmentsCount / deal.installmentsCount) * 100);

                  const dealTypeBadge =
                    deal.dealType === 'purchase' ? { label: 'خرید قسطی', color: 'bg-amber-500/20 text-amber-400 border-amber-500/30' } :
                    deal.dealType === 'sale' ? { label: 'فروش قسطی', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' } :
                    deal.dealType === 'loan_given' ? { label: 'وام/قرض با سود', color: 'bg-blue-500/20 text-blue-400 border-blue-500/30' } :
                    { label: 'وام/بهره گرفته‌شده', color: 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30' };

                  return (
                    <div
                      key={deal.id}
                      className={`p-4 rounded-3xl border transition-all space-y-3 ${
                        darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                      }`}
                    >
                      {/* Deal Header */}
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-bold text-sm text-slate-100">{deal.title}</h4>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${dealTypeBadge.color}`}>
                              {dealTypeBadge.label}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            طرف حساب: <span className="text-amber-400 font-bold">{deal.person}</span> • تاریخ شروع: {deal.startDate}
                          </p>
                        </div>

                        <button
                          onClick={() => handleDeleteDeal(deal.id)}
                          className="p-1.5 text-slate-500 hover:text-rose-400 transition-colors"
                          title="حذف پرونده"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Profit & Breakdown Highlight Box */}
                      <div className={`p-3 rounded-2xl border text-xs grid grid-cols-3 gap-2 text-center ${
                        darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                      }`}>
                        <div>
                          <span className="text-[10px] text-slate-400 block">اصل سرمایه:</span>
                          <span className="font-bold">{formatCurrency(deal.principalAmount, currency)}</span>
                        </div>

                        <div className="border-x border-slate-800/60 px-1">
                          <span className="text-[10px] text-amber-400 block font-bold">سود / بهره معامله:</span>
                          <span className="font-extrabold text-amber-400">{formatCurrency(deal.profitAmount, currency)}</span>
                        </div>

                        <div>
                          <span className="text-[10px] text-slate-400 block">مبلغ کل (اصل+سود):</span>
                          <span className="font-extrabold text-blue-400">{formatCurrency(deal.totalAmount, currency)}</span>
                        </div>
                      </div>

                      {/* Progress bar */}
                      <div className="space-y-1.5 text-xs">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400">
                            وضعیت اقساط: <strong className="text-slate-200">{deal.paidInstallmentsCount} از {deal.installmentsCount} قسط</strong> ({progressPct}%)
                          </span>
                          <span className="text-emerald-400 font-bold">
                            هر قسط: {formatCurrency(deal.installmentAmount, currency)}
                          </span>
                        </div>

                        <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-500 ${
                              isFinished ? 'bg-emerald-500' : 'bg-amber-500'
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center justify-between pt-1">
                        {isFinished ? (
                          <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="w-4 h-4" />
                            اقساط این معامله به طور کامل تسویه شده است.
                          </span>
                        ) : (
                          <button
                            onClick={() => handlePayInstallment(deal)}
                            className="px-4 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-md transition-all flex items-center gap-1.5"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>ثبت پرداخت قسط ({formatCurrency(deal.installmentAmount, currency)})</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================= */}
      {/* FULL PERSON DOSSIER MODAL (پرونده اختصاصی) */}
      {/* ========================================= */}
      {selectedPersonDossier && selectedPersonInfo && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className={`w-full max-w-lg p-5 rounded-3xl border shadow-2xl space-y-4 my-auto max-h-[90vh] flex flex-col ${
            darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'
          }`}>
            {/* Dossier Header */}
            <div className="flex items-center justify-between border-b pb-3 border-slate-800 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center justify-center font-bold text-base">
                  📁
                </div>
                <div>
                  <h3 className="font-extrabold text-base flex items-center gap-2">
                    پرونده مالی: {selectedPersonDossier}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    ریز کلیه تراکنش‌ها، اسناد و صورت‌حساب اختصاصی
                  </p>
                </div>
              </div>

              <button
                onClick={() => setSelectedPersonDossier(null)}
                className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 flex items-center justify-center text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {/* Scrollable Content inside Dossier */}
            <div className="overflow-y-auto space-y-4 pr-1 flex-1">
              {/* Dossier Summary Stat Cards */}
              <div className={`p-4 rounded-3xl border space-y-3 ${
                darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-100 border-slate-200'
              }`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-400">مانده نهایی پرونده:</span>
                  <span className={`text-lg font-extrabold ${
                    selectedPersonInfo.netBalance > 0
                      ? 'text-amber-500'
                      : selectedPersonInfo.netBalance < 0
                      ? 'text-indigo-500'
                      : 'text-emerald-500'
                  }`}>
                    {selectedPersonInfo.netBalance === 0
                      ? 'حساب تسویه کامل (صفر)'
                      : formatCurrency(Math.abs(selectedPersonInfo.netBalance), currency)}
                    {selectedPersonInfo.netBalance > 0 && ' (طلبکارم)'}
                    {selectedPersonInfo.netBalance < 0 && ' (بدهکارم)'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-[11px] border-t border-slate-800/60 pt-3">
                  <div className="p-2 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                    <span className="block text-[10px] text-slate-400">کل طلب‌ها</span>
                    <span className="font-bold">{formatCurrency(selectedPersonInfo.lendTotal, currency)}</span>
                  </div>
                  <div className="p-2 rounded-2xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                    <span className="block text-[10px] text-slate-400">کل بدهی‌ها</span>
                    <span className="font-bold">{formatCurrency(selectedPersonInfo.borrowTotal, currency)}</span>
                  </div>
                  <div className="p-2 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <span className="block text-[10px] text-slate-400">تعداد اسناد</span>
                    <span className="font-bold">{selectedPersonTxs.length} عدد</span>
                  </div>
                </div>
              </div>

              {/* Installment Deals with this person */}
              {(() => {
                const personDeals = installmentDeals.filter((d) => d.person.trim().toLowerCase() === selectedPersonDossier.trim().toLowerCase());
                if (personDeals.length === 0) return null;

                const totalPersonProfit = personDeals.reduce((sum, d) => sum + d.profitAmount, 0);

                return (
                  <div className={`p-3.5 rounded-3xl border space-y-2 text-xs ${
                    darkMode ? 'bg-slate-950/60 border-amber-500/30' : 'bg-amber-50/80 border-amber-200'
                  }`}>
                    <div className="flex items-center justify-between font-bold text-amber-400 border-b border-slate-800/60 pb-1.5">
                      <span className="flex items-center gap-1.5">
                        <Coins className="w-4 h-4" />
                        پرونده اقساط و سود معامله با {selectedPersonDossier}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 font-extrabold">
                        مجموع سود: {formatCurrency(totalPersonProfit, currency)}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {personDeals.map((deal) => (
                        <div key={deal.id} className="flex items-center justify-between p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-[11px]">
                          <div>
                            <span className="font-bold text-slate-200">{deal.title}</span>
                            <span className="text-slate-400 block">
                              اصل: {formatCurrency(deal.principalAmount, currency)} | سود: <strong className="text-amber-400">{formatCurrency(deal.profitAmount, currency)}</strong>
                            </span>
                          </div>

                          <div className="text-left">
                            <span className="text-emerald-400 font-bold block">{deal.paidInstallmentsCount} از {deal.installmentsCount} قسط</span>
                            <button
                              type="button"
                              onClick={() => handlePayInstallment(deal)}
                              disabled={deal.paidInstallmentsCount >= deal.installmentsCount}
                              className="mt-0.5 px-2 py-0.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-[10px]"
                            >
                              + پرداخت قسط
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Dossier Action Buttons (Share SMS / Telegram / Print PDF) */}
              <div className="grid grid-cols-3 gap-2 text-xs">
                <button
                  onClick={() => handleSendSMSStatement(selectedPersonDossier)}
                  className="py-2 px-2 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-1 shadow-sm transition-all text-[11px]"
                  title="ارسال صورت‌حساب با پیامک"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>ارسال پیامک</span>
                </button>

                <button
                  onClick={() => handleShareTelegramStatement(selectedPersonDossier)}
                  className="py-2 px-2 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-bold flex items-center justify-center gap-1 shadow-sm transition-all text-[11px]"
                  title="ارسال صورت‌حساب به تلگرام"
                >
                  <Send className="w-3.5 h-3.5 rotate-180" />
                  <span>تلگرام</span>
                </button>

                <button
                  onClick={() => handlePrintDossier(selectedPersonDossier)}
                  className={`py-2 px-2 rounded-2xl border font-bold flex items-center justify-center gap-1 transition-all text-[11px] ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700' : 'bg-slate-200 border-slate-300 text-slate-800 hover:bg-slate-300'
                  }`}
                  title="چاپ یا ذخیره صورت‌حساب به عنوان PDF"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>خروجی PDF</span>
                </button>
              </div>

              {/* Quick Add Entry directly to this Person's Dossier */}
              {onAddManualTransaction && (
                <div className={`p-4 rounded-3xl border space-y-3 ${
                  darkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}>
                  <h4 className="font-bold text-xs flex items-center gap-1.5 text-amber-400">
                    <Plus className="w-4 h-4" />
                    افزودن سند یا تسویه جدید به پرونده {selectedPersonDossier}
                  </h4>

                  <form onSubmit={handleAddTxToDossier} className="space-y-2.5 text-xs">
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDossierTxType('lend')}
                        className={`py-1.5 rounded-xl font-bold border transition-all ${
                          dossierTxType === 'lend' ? 'bg-amber-600 text-white border-amber-500' : 'bg-slate-800 border-slate-700 text-slate-400'
                        }`}
                      >
                        قرض دادم (طلب)
                      </button>
                      <button
                        type="button"
                        onClick={() => setDossierTxType('borrow')}
                        className={`py-1.5 rounded-xl font-bold border transition-all ${
                          dossierTxType === 'borrow' ? 'bg-indigo-600 text-white border-indigo-500' : 'bg-slate-800 border-slate-700 text-slate-400'
                        }`}
                      >
                        قرض گرفتم (بدهی)
                      </button>
                      <button
                        type="button"
                        onClick={() => setDossierTxType('settlement')}
                        className={`py-1.5 rounded-xl font-bold border transition-all ${
                          dossierTxType === 'settlement' ? 'bg-emerald-600 text-white border-emerald-500' : 'bg-slate-800 border-slate-700 text-slate-400'
                        }`}
                      >
                        تسویه‌حساب
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">مبلغ (تومان):</label>
                        <input
                          type="number"
                          value={dossierAmount}
                          onChange={(e) => setDossierAmount(e.target.value)}
                          placeholder="مثلاً ۱۰۰۰۰۰"
                          className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                            darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200'
                          }`}
                          required
                        />
                      </div>

                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">تاریخ:</label>
                        <input
                          type="date"
                          value={dossierDate}
                          onChange={(e) => setDossierDate(e.target.value)}
                          className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                            darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200'
                          }`}
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">بابت / توضیحات سند:</label>
                      <input
                        type="text"
                        value={dossierDesc}
                        onChange={(e) => setDossierDesc(e.target.value)}
                        placeholder="مثلاً: بابت خرید دنگ شام یا خرید بورس..."
                        className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                          darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200'
                        }`}
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs shadow-md transition-all"
                    >
                      ثبت سند در پرونده
                    </button>
                  </form>
                </div>
              )}

              {/* Itemized Transactions Table inside Dossier */}
              <div className="space-y-2">
                <h4 className="font-bold text-xs flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Receipt className="w-4 h-4 text-blue-400" />
                    ریز اسناد و صورت‌حساب ({selectedPersonTxs.length} مورد)
                  </span>
                </h4>

                {selectedPersonTxs.length === 0 ? (
                  <p className="text-center py-6 text-xs text-slate-500">
                    هنوز هیچ سندی برای این پرونده ثبت نشده است.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedPersonTxs.map((t) => {
                      const isLend = t.type === 'lend';
                      const isBorrow = t.type === 'borrow';
                      const isSettle = t.type === 'settlement';

                      return (
                        <div
                          key={t.id}
                          className={`p-3 rounded-2xl border text-xs flex items-center justify-between gap-2 ${
                            darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-100 border-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                              isLend
                                ? 'bg-amber-500/20 text-amber-400'
                                : isBorrow
                                ? 'bg-indigo-500/20 text-indigo-400'
                                : 'bg-emerald-500/20 text-emerald-400'
                            }`}>
                              {isLend ? '+' : isBorrow ? '-' : '✓'}
                            </div>

                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-slate-200">
                                  {isLend ? 'طلب (قرض دادم)' : isBorrow ? 'بدهی (قرض گرفتم)' : 'تسویه‌حساب'}
                                </span>
                                <span className="text-[10px] text-slate-400">({t.category})</span>
                              </div>
                              <p className="text-[11px] text-slate-400 line-clamp-1">
                                {t.description || 'بدون توضیح'}
                              </p>
                              <span className="text-[10px] text-slate-500 block">
                                {t.date}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className={`font-bold ${
                              isLend ? 'text-amber-400' : isBorrow ? 'text-indigo-400' : 'text-emerald-400'
                            }`}>
                              {formatCurrency(t.amount, currency)}
                            </span>

                            {onDeleteTransaction && (
                              <button
                                onClick={() => {
                                  if (confirm('آیا از حذف این سند از پرونده اطمینان دارید؟')) {
                                    onDeleteTransaction(t.id);
                                  }
                                }}
                                className="p-1 text-slate-500 hover:text-rose-400 transition-colors"
                                title="حذف سند"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Dossier Footer */}
            <div className="pt-2 border-t border-slate-800 flex justify-end shrink-0">
              <button
                onClick={() => setSelectedPersonDossier(null)}
                className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
              >
                بستن پرونده
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 3: INTEREST-BEARING ACCOUNTS (% سود لحظه‌ای/روزانه)     */}
      {/* ========================================================= */}
      {activeTab === 'interest' && (
        <div className="space-y-4 animate-fade-in">
          {/* Header Card */}
          <div className="p-5 rounded-3xl bg-gradient-to-tr from-slate-900 via-emerald-950 to-teal-900 text-white border border-emerald-500/30 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Percent className="w-5 h-5 text-emerald-400" />
                <span className="text-xs font-extrabold text-emerald-200">مدیریت حساب‌های سودده و سودگیر</span>
              </div>
              <button
                onClick={() => setShowAddInterestModal(true)}
                className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1 shadow-md transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>حساب جدید</span>
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              در این بخش، سود حاصل از سپرده‌های بانکی، سرمایه‌گذاری‌ها یا وام‌های سودده به صورت <strong className="text-emerald-400 font-bold">روزانه و لحظه‌ای</strong> بر اساس درصد نرخ سالانه محاسبه و نمایش داده می‌شود.
            </p>
          </div>

          {/* List of Interest Accounts */}
          <div className="space-y-3">
            <h3 className="font-bold text-xs text-slate-300 flex items-center justify-between">
              <span>فهرست حساب‌های فعال ({interestAccounts.length} مورد)</span>
            </h3>

            {interestAccounts.length === 0 ? (
              <div className="text-center py-10 text-slate-500 space-y-3">
                <Coins className="w-12 h-12 mx-auto opacity-30 text-emerald-500" />
                <p className="text-xs font-medium">هیچ حساب سودده یا سودگیری ثبت نشده است.</p>
                <button
                  onClick={() => setShowAddInterestModal(true)}
                  className="px-4 py-2 rounded-xl bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 text-xs font-bold border border-emerald-500/30"
                >
                  + افزودن اولین حساب سودده/سودگیر
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {interestAccounts.map((acc) => {
                  const { accruedProfit, elapsedDays, totalBalance } = calculateAccruedProfit(acc);
                  const isEarning = acc.accountType === 'earning_profit';

                  return (
                    <div
                      key={acc.id}
                      className={`p-4 rounded-3xl border space-y-3 transition-all ${
                        darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                      }`}
                    >
                      {/* Account Header */}
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-extrabold text-sm text-slate-100">{acc.title}</h4>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                              isEarning
                                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                                : 'bg-rose-500/20 text-rose-400 border-rose-500/30'
                            }`}>
                              {isEarning ? '🟢 سود می‌گیرم (درآمد)' : '🔴 سود می‌دهم (هزینه)'}
                            </span>
                          </div>
                          {acc.person && (
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              طرف حساب: <strong className="text-slate-200 font-bold">{acc.person}</strong>
                            </p>
                          )}
                        </div>

                        <button
                          onClick={() => handleDeleteInterestAccount(acc.id)}
                          className="p-1.5 text-slate-500 hover:text-rose-400"
                          title="حذف حساب"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Calculated Profit Cards */}
                      <div className={`p-3 rounded-2xl border grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs ${
                        darkMode ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
                      }`}>
                        <div>
                          <span className="text-[10px] text-slate-400 block">اصل سرمایه:</span>
                          <span className="font-bold">{formatCurrency(acc.principalAmount, currency)}</span>
                        </div>

                        <div className="border-r border-slate-800/60 pr-1">
                          <span className="text-[10px] text-slate-400 block">نرخ سود سالانه:</span>
                          <span className="font-extrabold text-amber-400">{acc.annualRatePercent}٪</span>
                        </div>

                        <div className="border-r border-slate-800/60 pr-1">
                          <span className="text-[10px] text-slate-400 block">روزهای سپری‌شده:</span>
                          <span className="font-bold text-slate-300">{elapsedDays.toLocaleString('fa-IR')} روز</span>
                        </div>

                        <div className="border-r border-slate-800/60 pr-1">
                          <span className="text-[10px] block font-bold text-emerald-400">سود روزانه تعلق‌گرفته:</span>
                          <span className={`font-extrabold ${isEarning ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {isEarning ? '+' : '-'}{formatCurrency(accruedProfit, currency)}
                          </span>
                        </div>
                      </div>

                      {/* Action Bar: Register profit into transactions */}
                      <div className="flex items-center justify-between pt-1 border-t border-slate-800/40 text-xs">
                        <span className="text-[11px] text-slate-400">
                          مجموع جدید کل: <strong className="text-slate-200 font-bold">{formatCurrency(totalBalance, currency)}</strong>
                        </span>

                        <button
                          onClick={() => handleRegisterAccruedProfit(acc)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 font-bold flex items-center gap-1.5 transition-all text-[11px]"
                        >
                          <Coins className="w-3.5 h-3.5" />
                          <span>ثبت سود در دفتر حساب</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
      {settlePerson && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-sm p-5 rounded-3xl border shadow-2xl space-y-4 ${
            darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'
          }`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-800">
              <h3 className="font-bold text-base flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                تسویه حساب با {settlePerson.person}
              </h3>
              <button
                onClick={() => setSettlePerson(null)}
                className="text-slate-400 hover:text-slate-200 text-xs font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSettleSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-400 block mb-1">
                  مبلغ تسویه (تومان):
                </label>
                <input
                  type="number"
                  value={settleAmountInput}
                  onChange={(e) => setSettleAmountInput(e.target.value)}
                  className={`w-full px-4 py-2.5 rounded-2xl border text-sm focus:outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
                  }`}
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSettlePerson(null)}
                  className="px-4 py-2 rounded-xl text-xs font-medium border border-slate-700 text-slate-300 hover:bg-slate-800"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md"
                >
                  ثبت تسویه‌حساب
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================= */}
      {/* NEW PERSON PROFILE CREATION MODAL         */}
      {/* ========================================= */}
      {showAddPersonModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-sm p-5 rounded-3xl border shadow-2xl space-y-4 ${
            darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'
          }`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-800">
              <h3 className="font-bold text-base flex items-center gap-2">
                <FolderOpen className="w-5 h-5 text-amber-500" />
                ایجاد پرونده جدید برای شخص
              </h3>
              <button
                onClick={() => setShowAddPersonModal(false)}
                className="text-slate-400 hover:text-slate-200 text-xs font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateNewPersonProfile} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-400 block mb-1">
                  نام و نام خانوادگی شخص:
                </label>
                <input
                  type="text"
                  value={newPersonName}
                  onChange={(e) => setNewPersonName(e.target.value)}
                  placeholder="مثلاً: علی رضایی یا شرکت نمونه"
                  className={`w-full px-4 py-2.5 rounded-2xl border text-sm focus:outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
                  }`}
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddPersonModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium border border-slate-700 text-slate-300 hover:bg-slate-800"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md"
                >
                  ایجاد پرونده
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================= */}
      {/* NEW INTEREST ACCOUNT CREATION MODAL       */}
      {/* ========================================= */}
      {showAddInterestModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-md p-5 rounded-3xl border shadow-2xl space-y-4 ${
            darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'
          }`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-800">
              <h3 className="font-bold text-sm flex items-center gap-2 text-emerald-400">
                <Percent className="w-5 h-5" />
                <span>افزودن حساب سودده یا سودگیر با نرخ درصد</span>
              </h3>
              <button
                onClick={() => setShowAddInterestModal(false)}
                className="text-slate-400 hover:text-slate-200 text-xs font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateInterestAccount} className="space-y-3 text-xs">
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">نوع حساب:</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setInterestAccountType('earning_profit')}
                    className={`p-2.5 rounded-xl border text-xs font-bold transition-all ${
                      interestAccountType === 'earning_profit'
                        ? 'bg-emerald-600 text-white border-emerald-500 shadow-md'
                        : 'bg-slate-800 border-slate-700 text-slate-400'
                    }`}
                  >
                    🟢 سود می‌گیرم (سپرده/وام)
                  </button>

                  <button
                    type="button"
                    onClick={() => setInterestAccountType('paying_profit')}
                    className={`p-2.5 rounded-xl border text-xs font-bold transition-all ${
                      interestAccountType === 'paying_profit'
                        ? 'bg-rose-600 text-white border-rose-500 shadow-md'
                        : 'bg-slate-800 border-slate-700 text-slate-400'
                    }`}
                  >
                    🔴 سود می‌دهم (وام گرفته)
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[10px] text-slate-400 block mb-1">عنوان حساب / نام سپرده:</label>
                <input
                  type="text"
                  value={interestTitle}
                  onChange={(e) => setInterestTitle(e.target.value)}
                  placeholder="مثلاً: سپرده بانک ملی، یا وام به علی"
                  className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
                  }`}
                  required
                />
              </div>

              <div>
                <label className="text-[10px] text-slate-400 block mb-1">طرف حساب (اختیاری):</label>
                <input
                  type="text"
                  value={interestPerson}
                  onChange={(e) => setInterestPerson(e.target.value)}
                  placeholder="مثلاً: بانک ملی، علی، یا رضا"
                  className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">اصل سرمایه (تومان):</label>
                  <input
                    type="number"
                    value={interestPrincipal}
                    onChange={(e) => setInterestPrincipal(e.target.value)}
                    placeholder="مثلاً ۱۰۰,۰۰۰,۰۰۰"
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none font-bold ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
                    }`}
                    required
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">نرخ سود سالانه (٪):</label>
                  <input
                    type="number"
                    step="any"
                    value={interestAnnualRate}
                    onChange={(e) => setInterestAnnualRate(e.target.value)}
                    placeholder="مثلاً ۲۰"
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none font-bold text-amber-400 ${
                      darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'
                    }`}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] text-slate-400 block mb-1">تاریخ شروع محاسبه سود:</label>
                <input
                  type="date"
                  value={interestStartDate}
                  onChange={(e) => setInterestStartDate(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
                  }`}
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddInterestModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium border border-slate-700 text-slate-300 hover:bg-slate-800"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md"
                >
                  ثبت و محاسبه روزانه سود
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
