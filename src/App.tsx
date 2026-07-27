import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { ChatView } from './components/ChatView';
import { ReportsView } from './components/ReportsView';
import { DebtsView } from './components/DebtsView';
import { TransactionsView } from './components/TransactionsView';
import { SettingsView } from './components/SettingsView';
import {
  Transaction,
  ChatMessage,
  TelegramSettings,
  CurrencyType,
  AppTab
} from './types';
import {
  loadTransactions,
  saveTransactions,
  loadChatMessages,
  saveChatMessages,
  loadTelegramSettings,
  loadCurrency,
  saveCurrency,
  calculateStats,
  calculatePersonBalances
} from './lib/db';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('chat');
  const [darkMode, setDarkMode] = useState(true);
  const [currency, setCurrencyState] = useState<CurrencyType>('TOMAN');
  const [language, setLanguage] = useState<'fa' | 'en'>('fa');

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [telegramSettings, setTelegramSettings] = useState<TelegramSettings>({
    botToken: '',
    chatId: '',
    autoBackupEnabled: false,
    lastBackupTime: null
  });
  const [isLoading, setIsLoading] = useState(false);

  // Initial Load
  useEffect(() => {
    setTransactions(loadTransactions());
    setChatMessages(loadChatMessages());
    setTelegramSettings(loadTelegramSettings());
    setCurrencyState(loadCurrency());
  }, []);

  const handleSetCurrency = (c: CurrencyType) => {
    setCurrencyState(c);
    saveCurrency(c);
  };

  const reloadAll = () => {
    setTransactions(loadTransactions());
    setChatMessages(loadChatMessages());
    setTelegramSettings(loadTelegramSettings());
  };

  const handleResetData = () => {
    localStorage.clear();
    setTransactions([]);
    const freshWelcomeMsg: ChatMessage[] = [
      {
        id: `msg_${Date.now()}`,
        sender: 'assistant',
        text: 'سلام! 👋 تمام اطلاعات با موفقیت پاک‌سازی گردید و سیستم ریست شد.\nمی‌توانید پیام جدید بفرستید یا بنویسید:\n• «۱۰ گرم طلا خریدم»\n• «۵۰۰ تتر به قیمت ۳۲ میلیون خریدم»\n• «۵۰ هزار تومان خرج ناهار کردم»',
        timestamp: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })
      }
    ];
    setChatMessages(freshWelcomeMsg);
    saveChatMessages(freshWelcomeMsg);
  };

  // Financial statistics
  const stats = calculateStats(transactions);
  const personBalances = calculatePersonBalances(transactions);
  const debtBadgeCount = personBalances.filter((p) => p.netBalance !== 0).length;

  // Handle Send Message (Conversational AI Parser Call)
  const handleSendMessage = async (text: string, isVoice = false) => {
    const userMsgId = `msg_${Date.now()}`;
    const timeNow = new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });

    const newMsg: ChatMessage = {
      id: userMsgId,
      sender: 'user',
      text,
      timestamp: timeNow,
      isVoice
    };

    const updatedMessages = [...chatMessages, newMsg];
    setChatMessages(updatedMessages);
    saveChatMessages(updatedMessages);

    setIsLoading(true);

    try {
      // Call Backend API Endpoint with recentTransactions context
      const response = await fetch('/api/parse-transaction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          contextStats: stats,
          language,
          recentTransactions: transactions.slice(0, 15),
          history: updatedMessages.slice(-10).map((m) => ({
            role: m.sender === 'user' ? 'user' : 'model',
            sender: m.sender,
            text: m.text
          }))
        })
      });

      const data = await response.json();

      let createdTxId: string | undefined = undefined;

      // Handle intent: delete_transaction
      if (data.intent === 'delete_transaction' && data.targetTxId) {
        const targetId = data.targetTxId;
        const updated = transactions.filter((t) => t.id !== targetId);
        setTransactions(updated);
        saveTransactions(updated);
      }

      // Handle intent: edit_transaction
      if (data.intent === 'edit_transaction' && data.targetTxId && data.updatedFields) {
        const targetId = data.targetTxId;
        const fields = data.updatedFields;
        const updated = transactions.map((t) => {
          if (t.id === targetId) {
            return {
              ...t,
              amount: fields.amount && fields.amount > 0 ? fields.amount : t.amount,
              category: fields.category || t.category,
              description: fields.description || t.description,
              person: fields.person !== undefined ? fields.person : t.person,
              type: fields.type || t.type,
              date: fields.date || t.date
            };
          }
          return t;
        });
        setTransactions(updated);
        saveTransactions(updated);
      }

      // If AI detected a valid new transaction to add
      if (data.intent === 'add_transaction' && data.transaction && data.transaction.amount > 0) {
        const txObj = data.transaction;
        const newTx: Transaction = {
          id: `tx_${Date.now()}`,
          type: txObj.type || 'expense',
          amount: Math.round(txObj.amount),
          category: txObj.category || 'سایر',
          person: txObj.person || undefined,
          date: txObj.date || new Date().toISOString().split('T')[0],
          description: txObj.description || text,
          createdAt: Date.now()
        };

        const updatedTxs = [newTx, ...transactions];
        setTransactions(updatedTxs);
        saveTransactions(updatedTxs);
        createdTxId = newTx.id;
      }

      // Add Assistant Message Reply
      const assistantMsg: ChatMessage = {
        id: `msg_${Date.now() + 1}`,
        sender: 'assistant',
        text: data.reply || 'پردازش انجام شد.',
        timestamp: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
        transactionId: createdTxId
      };

      const finalMessages = [...updatedMessages, assistantMsg];
      setChatMessages(finalMessages);
      saveChatMessages(finalMessages);

    } catch (err) {
      console.error('Failed to communicate with parse API:', err);
      // Fallback response
      const assistantMsg: ChatMessage = {
        id: `msg_${Date.now() + 1}`,
        sender: 'assistant',
        text: 'متأسفانه مشکلی در ارتباط پیش آمد. لطفاً دوباره تلاش کنید.',
        timestamp: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })
      };
      const finalMessages = [...updatedMessages, assistantMsg];
      setChatMessages(finalMessages);
      saveChatMessages(finalMessages);
    } finally {
      setIsLoading(false);
    }
  };

  // Add Settlement Transaction from DebtsView
  const handleAddSettlement = (person: string, amount: number) => {
    const todayStr = new Date().toISOString().split('T')[0];
    const newTx: Transaction = {
      id: `tx_${Date.now()}`,
      type: 'settlement',
      amount,
      category: 'تسویه حساب',
      person,
      description: `تسویه حساب با ${person}`,
      date: todayStr,
      createdAt: Date.now()
    };

    const updatedTxs = [newTx, ...transactions];
    setTransactions(updatedTxs);
    saveTransactions(updatedTxs);

    // Add chat note
    const timeNow = new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
    const formattedAmount = amount.toLocaleString('fa-IR');
    const msg: ChatMessage = {
      id: `msg_${Date.now()}`,
      sender: 'assistant',
      text: `تسویه‌حساب به مبلغ **${formattedAmount} تومان** با **${person}** با موفقیت ثبت گردید. ✅`,
      timestamp: timeNow,
      transactionId: newTx.id
    };

    const finalMessages = [...chatMessages, msg];
    setChatMessages(finalMessages);
    saveChatMessages(finalMessages);
  };

  // Manual Transaction Add
  const handleAddManualTransaction = (tx: Omit<Transaction, 'id' | 'createdAt'>) => {
    const newTx: Transaction = {
      ...tx,
      id: `tx_${Date.now()}`,
      createdAt: Date.now()
    };
    const updated = [newTx, ...transactions];
    setTransactions(updated);
    saveTransactions(updated);
  };

  // Update Transaction
  const handleUpdateTransaction = (updatedTx: Transaction) => {
    const updated = transactions.map((t) => (t.id === updatedTx.id ? updatedTx : t));
    setTransactions(updated);
    saveTransactions(updated);
  };

  // Delete Transaction
  const handleDeleteTransaction = (id: string) => {
    const updated = transactions.filter((t) => t.id !== id);
    setTransactions(updated);
    saveTransactions(updated);
  };

  return (
    <div className={`min-h-screen flex items-center justify-center sm:py-6 sm:px-4 transition-colors ${
      darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-200 text-slate-900'
    }`}>
      {/* Smartphone Outer Shell Container */}
      <div className={`w-full max-w-md h-screen sm:h-[840px] sm:rounded-[40px] sm:border-[8px] sm:shadow-2xl flex flex-col overflow-hidden relative ${
        darkMode
          ? 'bg-slate-950 sm:border-slate-800 sm:shadow-blue-900/20'
          : 'bg-slate-100 sm:border-slate-300 sm:shadow-slate-400/30'
      }`}>
        {/* Smartphone Camera Notch Notch on Desktop */}
        <div className="hidden sm:flex justify-center items-center py-1.5 bg-slate-900 text-slate-400 text-[10px]">
          <div className="w-16 h-3 bg-black rounded-full flex items-center justify-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-800" />
            <span className="w-2 h-2 rounded-full bg-slate-900 border border-slate-700" />
          </div>
        </div>

        {/* Header */}
        <Header
          darkMode={darkMode}
          setDarkMode={setDarkMode}
          currency={currency}
          setCurrency={handleSetCurrency}
          onRefresh={reloadAll}
          language={language}
          setLanguage={setLanguage}
        />

        {/* View Switcher */}
        <main className="flex-1 overflow-hidden relative">
          {activeTab === 'chat' && (
            <ChatView
              messages={chatMessages}
              transactions={transactions}
              onSendMessage={handleSendMessage}
              onDeleteTransaction={handleDeleteTransaction}
              onUpdateTransaction={handleUpdateTransaction}
              isLoading={isLoading}
              darkMode={darkMode}
              currency={currency}
              stats={stats}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              transactions={transactions}
              darkMode={darkMode}
              currency={currency}
            />
          )}

          {activeTab === 'debts' && (
            <DebtsView
              transactions={transactions}
              onAddSettlement={handleAddSettlement}
              onAddManualTransaction={handleAddManualTransaction}
              onDeleteTransaction={handleDeleteTransaction}
              darkMode={darkMode}
              currency={currency}
            />
          )}

          {activeTab === 'transactions' && (
            <TransactionsView
              transactions={transactions}
              onUpdateTransaction={handleUpdateTransaction}
              onDeleteTransaction={handleDeleteTransaction}
              onAddManualTransaction={handleAddManualTransaction}
              darkMode={darkMode}
              currency={currency}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              telegramSettings={telegramSettings}
              setTelegramSettings={setTelegramSettings}
              currency={currency}
              setCurrency={handleSetCurrency}
              darkMode={darkMode}
              setDarkMode={setDarkMode}
              onResetData={handleResetData}
              onReload={reloadAll}
            />
          )}
        </main>

        {/* Bottom Navigation Bar */}
        <BottomNav
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          darkMode={darkMode}
          debtBadgeCount={debtBadgeCount}
        />
      </div>
    </div>
  );
}
