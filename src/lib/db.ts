import { Transaction, ChatMessage, PersonBalance, TelegramSettings, CategorySummary, CurrencyType, InstallmentDeal, AssetItem, InterestAccount } from '../types';

const TRANSACTIONS_KEY = 'persian_acc_transactions_v1';
const CHAT_KEY = 'persian_acc_chat_v1';
const TELEGRAM_KEY = 'persian_acc_telegram_v1';
const CURRENCY_KEY = 'persian_acc_currency_v1';
const INSTALLMENTS_KEY = 'persian_acc_installments_v1';
const ASSETS_KEY = 'persian_acc_assets_v1';
const INTEREST_ACCOUNTS_KEY = 'persian_acc_interest_accounts_v1';

// Format numbers to Persian digits with thousands separators
export function toPersianDigits(n: number | string): string {
  if (n === null || n === undefined) return '۰';
  const numStr = typeof n === 'number' ? Math.round(n).toLocaleString('en-US') : n.toString();
  const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return numStr.replace(/\d/g, (digit) => persianDigits[parseInt(digit, 10)]);
}

// Format currency with symbol
export function formatCurrency(amountToman: number, currency: CurrencyType = 'TOMAN'): string {
  if (currency === 'RIAL') {
    const rial = amountToman * 10;
    return `${toPersianDigits(rial)} ریال`;
  }
  if (currency === 'USD') {
    // Approx rate 1 USD = 80,000 Toman for visualization
    const usd = (amountToman / 80000).toFixed(2);
    return `$${usd}`;
  }
  return `${toPersianDigits(amountToman)} تومان`;
}

// Seed Initial Data if empty
function getInitialTransactions(): Transaction[] {
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split('T')[0];

  return [
    {
      id: 'tx_seed_1',
      type: 'income',
      amount: 15000000,
      category: 'حقوق و درآمد',
      description: 'واریز حقوق ماهانه',
      date: yesterdayStr,
      createdAt: Date.now() - 86400000
    },
    {
      id: 'tx_seed_2',
      type: 'expense',
      amount: 120000,
      category: 'غذا و خوراکی',
      description: 'خرید ناهار رستوران',
      date: todayStr,
      createdAt: Date.now() - 3600000
    },
    {
      id: 'tx_seed_3',
      type: 'borrow',
      amount: 2000000,
      person: 'علی',
      category: 'بدهی و دریافت وام',
      description: 'قرض از علی برای تعمیر ماشین',
      date: todayStr,
      createdAt: Date.now() - 1800000
    }
  ];
}

function getInitialChatMessages(): ChatMessage[] {
  const timeNow = new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
  return [
    {
      id: 'msg_1',
      sender: 'assistant',
      text: 'سلام! 👋 من حسابدار شخصی هوشمند شما هستم.\nمی‌تونید پیام صوتی بفرستید یا بنویسید:\n• «۵۰ هزار تومان خرج ناهار کردم»\n• «۲ میلیون از علی قرض گرفتم»\n• «حقوق ۵ میلیونی‌ام واریز شد»\n• «چقدر خرج کردم؟»',
      timestamp: timeNow
    }
  ];
}

// Local Storage Handlers
export function loadTransactions(): Transaction[] {
  try {
    const raw = localStorage.getItem(TRANSACTIONS_KEY);
    if (!raw) {
      const seed = getInitialTransactions();
      saveTransactions(seed);
      return seed;
    }
    return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load transactions:', e);
    return [];
  }
}

export function saveTransactions(txs: Transaction[]): void {
  try {
    localStorage.setItem(TRANSACTIONS_KEY, JSON.stringify(txs));
  } catch (e) {
    console.error('Failed to save transactions:', e);
  }
}

export function loadChatMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_KEY);
    if (!raw) {
      const seed = getInitialChatMessages();
      saveChatMessages(seed);
      return seed;
    }
    return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load chat messages:', e);
    return [];
  }
}

export function saveChatMessages(msgs: ChatMessage[]): void {
  try {
    localStorage.setItem(CHAT_KEY, JSON.stringify(msgs));
  } catch (e) {
    console.error('Failed to save chat messages:', e);
  }
}

export function loadTelegramSettings(): TelegramSettings {
  try {
    const raw = localStorage.getItem(TELEGRAM_KEY);
    if (!raw) {
      return {
        botToken: '',
        chatId: '',
        autoBackupEnabled: false,
        lastBackupTime: null
      };
    }
    return JSON.parse(raw);
  } catch (e) {
    return { botToken: '', chatId: '', autoBackupEnabled: false, lastBackupTime: null };
  }
}

export function saveTelegramSettings(settings: TelegramSettings): void {
  localStorage.setItem(TELEGRAM_KEY, JSON.stringify(settings));
}

export function loadCurrency(): CurrencyType {
  return (localStorage.getItem(CURRENCY_KEY) as CurrencyType) || 'TOMAN';
}

export function saveCurrency(c: CurrencyType): void {
  localStorage.setItem(CURRENCY_KEY, c);
}

export function loadInstallmentDeals(): InstallmentDeal[] {
  try {
    const raw = localStorage.getItem(INSTALLMENTS_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load installment deals:', e);
    return [];
  }
}

export function saveInstallmentDeals(deals: InstallmentDeal[]): void {
  try {
    localStorage.setItem(INSTALLMENTS_KEY, JSON.stringify(deals));
  } catch (e) {
    console.error('Failed to save installment deals:', e);
  }
}

// Assets / Portfolio Storage Handlers
export function loadAssets(): AssetItem[] {
  try {
    const raw = localStorage.getItem(ASSETS_KEY);
    if (!raw) {
      // Default seed assets for demo if empty
      const defaultAssets: AssetItem[] = [
        {
          id: 'asset_1',
          name: 'تتر (USDT)',
          category: 'crypto',
          quantity: 1000,
          unit: 'تتر',
          purchaseUnitPrice: 88700,
          totalPurchaseCost: 88700000,
          currentUnitPrice: 91500,
          createdAt: Date.now() - 86400000 * 30,
          updatedAt: Date.now()
        },
        {
          id: 'asset_2',
          name: 'طلا ۱۸ عیار',
          category: 'gold',
          quantity: 10,
          unit: 'گرم',
          purchaseUnitPrice: 5000000,
          totalPurchaseCost: 50000000,
          currentUnitPrice: 5350000,
          createdAt: Date.now() - 86400000 * 60,
          updatedAt: Date.now()
        }
      ];
      saveAssets(defaultAssets);
      return defaultAssets;
    }
    return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load assets:', e);
    return [];
  }
}

export function saveAssets(assets: AssetItem[]): void {
  try {
    localStorage.setItem(ASSETS_KEY, JSON.stringify(assets));
  } catch (e) {
    console.error('Failed to save assets:', e);
  }
}

// Interest-Bearing Accounts Storage Handlers
export function loadInterestAccounts(): InterestAccount[] {
  try {
    const raw = localStorage.getItem(INTEREST_ACCOUNTS_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load interest accounts:', e);
    return [];
  }
}

export function saveInterestAccounts(accounts: InterestAccount[]): void {
  try {
    localStorage.setItem(INTEREST_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch (e) {
    console.error('Failed to save interest accounts:', e);
  }
}

// Real-time Accrued Daily/Instant Profit Calculation for Interest Accounts
export function calculateAccruedProfit(account: InterestAccount) {
  const start = new Date(account.startDate).getTime();
  const now = Date.now();
  const elapsedMs = Math.max(0, now - start);
  const elapsedDays = Math.max(0, Math.floor(elapsedMs / (1000 * 60 * 60 * 24)));
  
  // Daily interest rate = (Annual Rate / 365) / 100
  const dailyRate = (account.annualRatePercent / 100) / 365;
  const accruedProfit = Math.round(account.principalAmount * dailyRate * elapsedDays);

  return {
    elapsedDays,
    accruedProfit,
    totalBalance: account.principalAmount + accruedProfit
  };
}

// Financial Statistics Calculation
export function calculateStats(txs: Transaction[]) {
  let totalIncome = 0;
  let totalExpense = 0;
  let totalLend = 0; // Money given out (طلبکاری)
  let totalBorrow = 0; // Money taken in (بدهکاری)
  let totalSettlement = 0;

  txs.forEach((tx) => {
    if (tx.type === 'income') totalIncome += tx.amount;
    else if (tx.type === 'expense') totalExpense += tx.amount;
    else if (tx.type === 'lend') totalLend += tx.amount;
    else if (tx.type === 'borrow') totalBorrow += tx.amount;
    else if (tx.type === 'settlement') totalSettlement += tx.amount;
  });

  // Current balance = Income + Borrows - Expenses - Lends
  const balance = totalIncome + totalBorrow - totalExpense - totalLend;

  return {
    totalIncome,
    totalExpense,
    totalLend,
    totalBorrow,
    balance
  };
}

// Breakdown of debts/credits per person
export function calculatePersonBalances(txs: Transaction[]): PersonBalance[] {
  const personMap = new Map<string, { lend: number; borrow: number; lastDate: string }>();

  txs.forEach((tx) => {
    if (!tx.person) return;
    const name = tx.person.trim();
    if (!name) return;

    const current = personMap.get(name) || { lend: 0, borrow: 0, lastDate: tx.date };

    if (tx.type === 'lend') {
      current.lend += tx.amount;
    } else if (tx.type === 'borrow') {
      current.borrow += tx.amount;
    } else if (tx.type === 'settlement') {
      // If we settle, reduce net balance appropriately
      if (current.borrow > current.lend) {
        current.borrow = Math.max(0, current.borrow - tx.amount);
      } else {
        current.lend = Math.max(0, current.lend - tx.amount);
      }
    }

    if (tx.date > current.lastDate) {
      current.lastDate = tx.date;
    }

    personMap.set(name, current);
  });

  const list: PersonBalance[] = [];
  personMap.forEach((val, person) => {
    // netBalance > 0 -> They owe me (طلب), netBalance < 0 -> I owe them (بدهی)
    const netBalance = val.lend - val.borrow;
    list.push({
      person,
      netBalance,
      lendTotal: val.lend,
      borrowTotal: val.borrow,
      lastDate: val.lastDate
    });
  });

  return list.sort((a, b) => Math.abs(b.netBalance) - Math.abs(a.netBalance));
}

// Category breakdown for expenses
export function calculateCategoryBreakdown(txs: Transaction[]): CategorySummary[] {
  const expenses = txs.filter((t) => t.type === 'expense');
  const catMap = new Map<string, number>();
  let grandTotal = 0;

  expenses.forEach((t) => {
    const cat = t.category || 'سایر';
    catMap.set(cat, (catMap.get(cat) || 0) + t.amount);
    grandTotal += t.amount;
  });

  const colors = [
    '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6',
    '#EC4899', '#06B6D4', '#64748B', '#F97316', '#14B8A6'
  ];

  const result: CategorySummary[] = [];
  let colorIdx = 0;

  catMap.forEach((amt, category) => {
    result.push({
      category,
      amount: amt,
      color: colors[colorIdx % colors.length],
      percentage: grandTotal > 0 ? Math.round((amt / grandTotal) * 100) : 0
    });
    colorIdx++;
  });

  return result.sort((a, b) => b.amount - a.amount);
}

// Backup Functions
export function exportBackupJSON(): string {
  const transactions = loadTransactions();
  const chatMessages = loadChatMessages();
  const telegram = loadTelegramSettings();
  const installmentDeals = loadInstallmentDeals();
  const assets = loadAssets();
  const interestAccounts = loadInterestAccounts();
  const backupObj = {
    app: 'PersianPersonalAccountant',
    version: '1.0.0',
    exportDate: new Date().toISOString(),
    transactions,
    chatMessages,
    telegram,
    installmentDeals,
    assets,
    interestAccounts
  };
  return JSON.stringify(backupObj, null, 2);
}

export function downloadBackupFile(): void {
  const jsonStr = exportBackupJSON();
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `persian_acc_backup_${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function importBackupJSON(jsonStr: string): boolean {
  try {
    const data = JSON.parse(jsonStr);
    if (Array.isArray(data.transactions)) {
      saveTransactions(data.transactions);
    }
    if (Array.isArray(data.chatMessages)) {
      saveChatMessages(data.chatMessages);
    }
    if (Array.isArray(data.installmentDeals)) {
      saveInstallmentDeals(data.installmentDeals);
    }
    if (Array.isArray(data.assets)) {
      saveAssets(data.assets);
    }
    if (Array.isArray(data.interestAccounts)) {
      saveInterestAccounts(data.interestAccounts);
    }
    if (data.telegram) {
      saveTelegramSettings(data.telegram);
    }
    return true;
  } catch (e) {
    console.error('Failed to import backup JSON:', e);
    return false;
  }
}

// Telegram Share & Bot API Backup
export async function sendBackupToTelegramBot(settings: TelegramSettings): Promise<{ success: boolean; message: string }> {
  if (!settings.botToken || !settings.chatId) {
    return {
      success: false,
      message: 'لطفاً توکن ربات تلگرام و Chat ID خود را در تنظیمات وارد کنید.'
    };
  }

  try {
    const jsonStr = exportBackupJSON();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const formData = new FormData();
    formData.append('chat_id', settings.chatId);
    formData.append('caption', `📦 پشتیبان حسابدار هوشمند شخصی\nتاریخ: ${new Date().toLocaleDateString('fa-IR')}`);
    formData.append('document', blob, `backup_${new Date().toISOString().split('T')[0]}.json`);

    const resp = await fetch(`https://api.telegram.org/bot${settings.botToken}/sendDocument`, {
      method: 'POST',
      body: formData
    });

    const resData = await resp.json();
    if (resData.ok) {
      // Save last backup timestamp
      saveTelegramSettings({
        ...settings,
        lastBackupTime: new Date().toISOString()
      });
      return {
        success: true,
        message: 'فایل پشتیبان با موفقیت به تلگرام شما ارسال شد! ✈️'
      };
    } else {
      return {
        success: false,
        message: `خطای تلگرام: ${resData.description || 'اطلاعات توکن یا چت آی‌دی نادرست است.'}`
      };
    }
  } catch (err: any) {
    return {
      success: false,
      message: `خطا در اتصال به تلگرام: ${err.message || 'مشکل شبکه'}`
    };
  }
}
