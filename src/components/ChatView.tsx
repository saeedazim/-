import React, { useState, useEffect, useRef } from 'react';
import {
  Send,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Trash2,
  Pencil,
  CheckCircle2,
  User,
  Bot,
  Sparkles,
  ArrowDownLeft,
  ArrowUpRight,
  HandCoins,
  Receipt,
  RotateCcw,
  X
} from 'lucide-react';
import { ChatMessage, Transaction, CurrencyType } from '../types';
import { formatCurrency, toPersianDigits } from '../lib/db';

interface ChatViewProps {
  messages: ChatMessage[];
  transactions: Transaction[];
  onSendMessage: (text: string, isVoice?: boolean) => Promise<void>;
  onDeleteTransaction: (id: string) => void;
  onUpdateTransaction?: (tx: Transaction) => void;
  isLoading: boolean;
  darkMode: boolean;
  currency: CurrencyType;
  stats: { balance: number; totalIncome: number; totalExpense: number };
}

export const ChatView: React.FC<ChatViewProps> = ({
  messages,
  transactions,
  onSendMessage,
  onDeleteTransaction,
  onUpdateTransaction,
  isLoading,
  darkMode,
  currency,
  stats
}) => {
  const [inputText, setInputText] = useState('');
  // Voice recognition locale & dialect state
  const [speechLocale, setSpeechLocale] = useState<'fa-IR' | 'fa-AF' | 'tg-TJ'>('fa-IR');
  const [isListening, setIsListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);

  // Edit modal state in chat
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);

  const recognitionRef = useRef<any>(null);
  const isListeningRef = useRef<boolean>(false);

  // Auto-scroll to latest message
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // Speech Recognition Setup with dynamic locale & dialect support
  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = true; // Enable continuous listening
      rec.interimResults = true;
      rec.lang = speechLocale; // Dynamic Persian locale (Iran dialects, Dari, Tajik)

      rec.onresult = (event: any) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript) {
          setInputText(transcript);
        }
      };

      rec.onerror = (event: any) => {
        console.warn('Speech recognition error:', event.error);
        if (event.error === 'no-speech') {
          return;
        }
        isListeningRef.current = false;
        setIsListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setMicError('دسترسی به میکروفون توسط مرورگر مسدود شده است. لطفاً اجازه دسترسی صادر کنید.');
        } else {
          setMicError(`خطا در دریافت صدا (${event.error}). می‌توانید متن را تایپ کنید.`);
        }
      };

      rec.onend = () => {
        if (isListeningRef.current) {
          try {
            rec.start();
          } catch (e) {
            isListeningRef.current = false;
            setIsListening(false);
          }
        } else {
          setIsListening(false);
        }
      };

      recognitionRef.current = rec;
    }
  }, [speechLocale]);

  const toggleVoiceRecording = () => {
    setMicError(null);
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setMicError('مرورگر شما از قابلیت تشخیص گفتار پشتیبانی نمی‌کند. لطفاً از مرورگر Chrome یا Edge استفاده نمایید.');
      return;
    }

    if (!recognitionRef.current) {
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = speechLocale;

      rec.onresult = (event: any) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript) {
          setInputText(transcript);
        }
      };

      rec.onerror = (event: any) => {
        console.warn('Speech recognition error:', event.error);
        if (event.error === 'no-speech') return;
        isListeningRef.current = false;
        setIsListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setMicError('دسترسی به میکروفون مسدود شده است.');
        } else {
          setMicError(`خطا در دریافت صدا (${event.error}).`);
        }
      };

      rec.onend = () => {
        if (isListeningRef.current) {
          try {
            rec.start();
          } catch (e) {
            isListeningRef.current = false;
            setIsListening(false);
          }
        } else {
          setIsListening(false);
        }
      };

      recognitionRef.current = rec;
    }

    if (isListening) {
      isListeningRef.current = false;
      try {
        recognitionRef.current.stop();
      } catch (e) {}
      setIsListening(false);
    } else {
      try {
        isListeningRef.current = true;
        recognitionRef.current.lang = speechLocale;
        recognitionRef.current.start();
        setIsListening(true);
      } catch (err: any) {
        console.error('Failed to start speech recognition:', err);
        isListeningRef.current = false;
        setIsListening(false);
        setMicError('شروع ضبط صوتی با خطا مواجه شد.');
      }
    }
  };

  // Text-To-Speech (Persian/English synthesis)
  const speakText = (msgId: string, text: string) => {
    if (!('speechSynthesis' in window)) {
      alert('مرورگر شما از خواندن متن پشتیبانی نمی‌کند.');
      return;
    }

    if (speakingMsgId === msgId) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      return;
    }

    window.speechSynthesis.cancel();
    // Clean markdown bolding
    const clean = text.replace(/\*\*/g, '').replace(/[\#\_]/g, '');

    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = 'fa-IR';
    utterance.rate = 1.0;

    utterance.onend = () => setSpeakingMsgId(null);
    utterance.onerror = () => setSpeakingMsgId(null);

    setSpeakingMsgId(msgId);
    window.speechSynthesis.speak(utterance);
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim() || isLoading) return;

    const text = inputText;
    setInputText('');
    setMicError(null);
    if (isListening && recognitionRef.current) {
      isListeningRef.current = false;
      try {
        recognitionRef.current.stop();
      } catch (e) {}
      setIsListening(false);
    }

    await onSendMessage(text, false);
  };

  const quickPrompts = [
    '۱۰۰۰ تتر خریدم',
    '۱۰ گرم طلا خریدم',
    'تراکنش آخر رو پاک کن',
    'تراکنش ناهار رو بکن ۷۰ هزار تومان',
    '۵۰ هزار تومان خرج ناهار کردم',
    '۲ میلیون از علی قرض گرفتم',
    'چقدر خرج کردم؟',
    'موجودی من چقدره؟'
  ];

  return (
    <div className={`flex flex-col h-full relative ${darkMode ? 'bg-slate-950' : 'bg-slate-100'}`}>
      {/* Top Telegram Style Chat Header info bar with Accent & Dialect Badge */}
      <div className={`px-4 py-2 border-b text-xs flex items-center justify-between z-10 ${
        darkMode ? 'bg-slate-900/90 border-slate-800 text-slate-300' : 'bg-white/90 border-slate-200 text-slate-700'
      } backdrop-blur-sm`}>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="font-bold text-slate-200">ربات هوشمند (پشتیبانی از لهجه‌های فارسی)</span>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <span className="text-slate-400">لهجه:</span>
          <select
            value={speechLocale}
            onChange={(e) => setSpeechLocale(e.target.value as any)}
            className={`px-2 py-0.5 rounded-lg border font-bold text-[11px] focus:outline-none cursor-pointer ${
              darkMode ? 'bg-slate-800 border-slate-700 text-amber-400' : 'bg-slate-100 border-slate-300 text-amber-600'
            }`}
          >
            <option value="fa-IR">🇮🇷 فارسی (ایران و لهجه‌های محلی)</option>
            <option value="fa-AF">🇦🇫 فارسی دری (افغانستان)</option>
            <option value="tg-TJ">🇹🇯 تاجیکی (تاجیکستان)</option>
          </select>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';
          // Find associated transaction if present
          const associatedTx = msg.transactionId
            ? transactions.find((t) => t.id === msg.transactionId)
            : null;

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} space-y-1.5`}
            >
              <div className="flex items-end gap-2 max-w-[88%] sm:max-w-[80%]">
                {!isUser && (
                  <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-cyan-500 flex items-center justify-center text-white shrink-0 shadow-sm">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`rounded-2xl px-4 py-3 shadow-sm text-sm leading-relaxed relative transition-all ${
                    isUser
                      ? 'bg-blue-600 text-white rounded-br-none'
                      : darkMode
                      ? 'bg-slate-800 text-slate-100 border border-slate-700/60 rounded-bl-none'
                      : 'bg-white text-slate-800 border border-slate-200/80 rounded-bl-none'
                  }`}
                >
                  {/* Text message with basic formatting support */}
                  <div className="whitespace-pre-wrap break-words">
                    {msg.text.split('\n').map((line, i) => {
                      // Bold formatting check **text**
                      const parts = line.split(/(\*\*.*?\*\*)/g);
                      return (
                        <p key={i} className="min-h-[1.25rem]">
                          {parts.map((part, pIdx) => {
                            if (part.startsWith('**') && part.endsWith('**')) {
                              return (
                                <strong key={pIdx} className={isUser ? 'text-cyan-200' : 'text-blue-500 font-bold'}>
                                  {part.slice(2, -2)}
                                </strong>
                              );
                            }
                            return part;
                          })}
                        </p>
                      );
                    })}
                  </div>

                  {/* Embedded Transaction Confirmation Card */}
                  {associatedTx && (
                    <div className={`mt-3 pt-2.5 border-t text-xs rounded-xl p-2.5 space-y-1.5 ${
                      isUser
                        ? 'border-blue-500/40 bg-blue-700/40 text-blue-100'
                        : darkMode
                        ? 'border-slate-700 bg-slate-900/60 text-slate-200'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}>
                      <div className="flex items-center justify-between font-semibold">
                        <span className="flex items-center gap-1">
                          {associatedTx.type === 'expense' && <ArrowUpRight className="w-3.5 h-3.5 text-rose-400" />}
                          {associatedTx.type === 'income' && <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-400" />}
                          {associatedTx.type === 'lend' && <HandCoins className="w-3.5 h-3.5 text-amber-400" />}
                          {associatedTx.type === 'borrow' && <Receipt className="w-3.5 h-3.5 text-indigo-400" />}
                          {associatedTx.type === 'settlement' && <CheckCircle2 className="w-3.5 h-3.5 text-teal-400" />}
                          
                          {associatedTx.type === 'expense' && 'هزینه'}
                          {associatedTx.type === 'income' && 'درآمد'}
                          {associatedTx.type === 'lend' && 'طلبکاری (وام دادن)'}
                          {associatedTx.type === 'borrow' && 'بدهکاری (وام گرفتن)'}
                          {associatedTx.type === 'settlement' && 'تسویه حساب'}
                        </span>
                        <span className="font-bold text-sm">
                          {formatCurrency(associatedTx.amount, currency)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px] opacity-90">
                        <span>دسته: {associatedTx.category}</span>
                        {associatedTx.person && <span>طرف حساب: {associatedTx.person}</span>}
                        <span>{associatedTx.date}</span>
                      </div>

                      <div className="flex items-center justify-end gap-3 pt-1 border-t border-slate-700/40">
                        {onUpdateTransaction && (
                          <button
                            onClick={() => setEditingTx(associatedTx)}
                            className="text-amber-400 hover:text-amber-300 flex items-center gap-1 text-[11px] font-medium"
                            title="ویرایش مستقیم تراکنش"
                          >
                            <Pencil className="w-3 h-3" />
                            ویرایش
                          </button>
                        )}
                        <button
                          onClick={() => onDeleteTransaction(associatedTx.id)}
                          className="text-rose-400 hover:text-rose-300 flex items-center gap-1 text-[11px] font-medium"
                          title="حذف تراکنش"
                        >
                          <Trash2 className="w-3 h-3" />
                          حذف
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Message Footer: Timestamp & TTS */}
                  <div className={`mt-1.5 flex items-center justify-between text-[10px] ${
                    isUser ? 'text-blue-200' : 'text-slate-400'
                  }`}>
                    <span>{msg.timestamp}</span>
                    {!isUser && (
                      <button
                        onClick={() => speakText(msg.id, msg.text)}
                        className="p-1 rounded-full hover:bg-slate-700/30 transition-colors ml-1"
                        title="پخش صوتی"
                      >
                        {speakingMsgId === msg.id ? (
                          <VolumeX className="w-3.5 h-3.5 text-amber-400 animate-bounce" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {isUser && (
                  <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center text-white shrink-0 shadow-sm">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Loading Spinner Indicator */}
        {isLoading && (
          <div className="flex items-center gap-2 text-slate-400 text-xs py-2 px-1">
            <div className="w-6 h-6 rounded-full bg-blue-600/20 flex items-center justify-center text-blue-500 animate-spin">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
            <span>در حال تحلیل و پردازش هوشمند...</span>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Microphone error banner if any */}
      {micError && (
        <div className="mx-3 my-1.5 p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs flex items-start justify-between gap-2">
          <div className="flex items-start gap-1.5">
            <MicOff className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <p className="leading-snug">{micError}</p>
          </div>
          <button
            onClick={() => setMicError(null)}
            className="text-amber-400/80 hover:text-amber-200 text-xs font-bold shrink-0 px-1"
          >
            ✕
          </button>
        </div>
      )}

      {/* Quick Suggestion Chips */}
      <div className={`px-3 py-2 border-t overflow-x-auto whitespace-nowrap flex items-center gap-2 no-scrollbar ${
        darkMode ? 'bg-slate-900 border-slate-800' : 'bg-slate-200/60 border-slate-200'
      }`}>
        <span className="text-[11px] text-slate-400 font-medium shrink-0">پیشنهاد:</span>
        {quickPrompts.map((prompt, idx) => (
          <button
            key={idx}
            onClick={() => {
              setInputText(prompt);
            }}
            className={`text-xs px-2.5 py-1 rounded-full border transition-all shrink-0 hover:scale-105 active:scale-95 ${
              darkMode
                ? 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-blue-600 hover:text-white'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-blue-600 hover:text-white'
            }`}
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Voice Transcript Floating Pulse */}
      {isListening && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 bg-blue-600 text-white px-4 py-2 rounded-full shadow-lg text-xs flex items-center gap-2 animate-pulse z-20">
          <Mic className="w-4 h-4 animate-bounce" />
          <span>در حال ضبط و شنیدن صدای شما (فارسی)...</span>
        </div>
      )}

      {/* Chat Input Bar */}
      <form
        onSubmit={handleSend}
        className={`p-3 border-t flex items-center gap-2 ${
          darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        <button
          type="button"
          onClick={toggleVoiceRecording}
          className={`p-2.5 rounded-2xl transition-all shadow-sm ${
            isListening
              ? 'bg-rose-500 text-white ring-4 ring-rose-500/20 animate-pulse'
              : darkMode
              ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
          title={isListening ? 'توقف ضبط صوتی' : 'ورودی صوتی (Persian Speech-to-Text)'}
        >
          {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
        </button>

        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="پیام خود را بنویسید یا بگویید (مثال: ۵۰ هزار خرج ناهار)..."
          className={`flex-1 px-4 py-2.5 rounded-2xl text-sm border focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition-colors ${
            darkMode
              ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder-slate-500'
              : 'bg-slate-100 border-slate-200 text-slate-800 placeholder-slate-400'
          }`}
          disabled={isLoading}
        />

        <button
          type="submit"
          disabled={!inputText.trim() || isLoading}
          className={`p-2.5 rounded-2xl font-bold transition-all shadow-md flex items-center justify-center ${
            inputText.trim() && !isLoading
              ? 'bg-blue-600 hover:bg-blue-500 text-white scale-100'
              : 'bg-slate-700 text-slate-500 cursor-not-allowed opacity-50'
          }`}
        >
          <Send className="w-5 h-5 rotate-180" />
        </button>
      </form>

      {/* Inline Edit Transaction Modal */}
      {editingTx && onUpdateTransaction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className={`w-full max-w-md p-5 rounded-3xl border shadow-2xl space-y-4 ${
            darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-800">
              <h3 className="font-extrabold text-sm flex items-center gap-2 text-amber-500">
                <Pencil className="w-4 h-4" />
                ویرایش مستقیم تراکنش
              </h3>
              <button
                onClick={() => setEditingTx(null)}
                className="p-1 rounded-full text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                onUpdateTransaction(editingTx);
                setEditingTx(null);
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="text-slate-400 block mb-1">مبلغ (تومان):</label>
                <input
                  type="number"
                  value={editingTx.amount}
                  onChange={(e) => setEditingTx({ ...editingTx, amount: parseInt(e.target.value, 10) || 0 })}
                  className={`w-full px-3 py-2 rounded-xl border text-sm font-bold focus:outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-amber-400' : 'bg-slate-100 border-slate-200 text-amber-600'
                  }`}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-400 block mb-1">دسته:</label>
                  <input
                    type="text"
                    value={editingTx.category}
                    onChange={(e) => setEditingTx({ ...editingTx, category: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
                    }`}
                    required
                  />
                </div>

                <div>
                  <label className="text-slate-400 block mb-1">طرف حساب:</label>
                  <input
                    type="text"
                    value={editingTx.person || ''}
                    onChange={(e) => setEditingTx({ ...editingTx, person: e.target.value || undefined })}
                    placeholder="اختیاری"
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-400 block mb-1">شرح / عنوان:</label>
                <input
                  type="text"
                  value={editingTx.description}
                  onChange={(e) => setEditingTx({ ...editingTx, description: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
                  }`}
                  required
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingTx(null)}
                  className="flex-1 py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold transition-all"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold shadow-md transition-all"
                >
                  ذخیره تغییرات
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
