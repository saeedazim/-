export type TransactionType = 'expense' | 'income' | 'lend' | 'borrow' | 'settlement';

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number; // in Toman
  category: string;
  person?: string;
  date: string; // ISO YYYY-MM-DD
  description: string;
  createdAt: number; // Date.now()
  principalAmount?: number; // اصل سرمایه (در معامله قسطی یا بهره‌ای)
  profitAmount?: number; // سود / بهره / کارمزد معامله
  installmentsCount?: number; // تعداد اقساط
}

export interface InstallmentDeal {
  id: string;
  title: string; // e.g. "خرید قسطی گوشی آیفون"
  person: string; // e.g. "علی" یا "فروشگاه رضا"
  dealType: 'purchase' | 'sale' | 'loan_given' | 'loan_taken';
  // purchase = خرید قسطی (من خریدم)
  // sale = فروش قسطی (من فروختم)
  // loan_given = وام/قرض داده‌شده با سود
  // loan_taken = وام/قرض گرفته‌شده با سود
  principalAmount: number; // مبلغ اصل (تومان)
  profitAmount: number; // مبلغ سود یا بهره (تومان)
  totalAmount: number; // مبلغ کل (اصل + سود)
  installmentsCount: number; // تعداد اقساط
  installmentAmount: number; // مبلغ هر قسط
  paidInstallmentsCount: number; // تعداد اقساط پرداخت/دریافت شده
  startDate: string; // تاریخ شروع
  description?: string;
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string; // HH:MM or formatted time
  transactionId?: string;
  isVoice?: boolean;
}

export interface PersonBalance {
  person: string;
  netBalance: number; // Positive = They owe me (طلب), Negative = I owe them (بدهی)
  lendTotal: number;
  borrowTotal: number;
  lastDate: string;
}

export interface TelegramSettings {
  botToken: string;
  chatId: string;
  autoBackupEnabled: boolean;
  lastBackupTime: string | null;
}

export interface CategorySummary {
  category: string;
  amount: number;
  color: string;
  percentage: number;
}

export type CurrencyType = 'TOMAN' | 'RIAL' | 'USD';

export type AssetCategory = 'crypto' | 'currency' | 'gold' | 'stock' | 'real_estate' | 'other';

export interface AssetItem {
  id: string;
  name: string; // e.g. "تتر", "سهام فولاد", "زمین دماوند", "طلا ۱۸ عیار"
  category: AssetCategory;
  quantity: number; // e.g., 1000, 10, 1, 200
  unit: string; // e.g., "تتر", "گرم", "متر مربع", "سهم", "دلار"
  purchaseUnitPrice: number; // قیمت خرید هر واحد (تومان)
  totalPurchaseCost: number; // قیمت خرید کل (تومان)
  currentUnitPrice: number; // قیمت روز هر واحد (تومان)
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export interface InterestAccount {
  id: string;
  title: string; // e.g. "سپرده بانک ملی", "وام به علی با سود"
  person?: string; // e.g. "علی" or "بانک"
  accountType: 'earning_profit' | 'paying_profit'; // earning_profit = سود می‌گیرم, paying_profit = سود می‌دهم
  principalAmount: number; // مبلغ اصل سرمایه (تومان)
  annualRatePercent: number; // درصد سود سالانه (مثلاً ۲۰٪)
  startDate: string; // تاریخ شروع (YYYY-MM-DD)
  description?: string;
  createdAt: number;
}

export type AppTab = 'chat' | 'reports' | 'debts' | 'transactions' | 'settings';
