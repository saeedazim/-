import React from 'react';
import { User, Volume2, Sun, Moon, Sparkles, RefreshCw, Mic } from 'lucide-react';
import { CurrencyType } from '../types';

interface HeaderProps {
  darkMode: boolean;
  setDarkMode: (val: boolean | ((prev: boolean) => boolean)) => void;
  currency: CurrencyType;
  setCurrency: (c: CurrencyType) => void;
  onRefresh: () => void;
  language: 'fa' | 'en';
  setLanguage: (lang: 'fa' | 'en') => void;
}

export const Header: React.FC<HeaderProps> = ({
  darkMode,
  setDarkMode,
  currency,
  setCurrency,
  onRefresh,
  language,
  setLanguage
}) => {
  return (
    <header className={`px-4 py-3 border-b flex items-center justify-between transition-colors ${
      darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'
    }`}>
      {/* Brand title with Speaking Person Icon */}
      <div className="flex items-center gap-2.5">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 flex items-center justify-center text-white shadow-md shadow-blue-500/20 relative overflow-hidden group" title="حسابیار صوتی گوینده">
          <div className="flex items-center gap-0.5">
            <User className="w-4 h-4" />
            <Volume2 className="w-3.5 h-3.5 text-cyan-200 animate-pulse" />
          </div>
          <div className="absolute -bottom-1 -right-1 bg-cyan-400 w-2.5 h-2.5 rounded-full border border-slate-900" />
        </div>
        <div>
          <div className="flex items-center gap-1.5">
            <h1 className="font-extrabold text-base leading-tight tracking-tight flex items-baseline gap-1">
              {language === 'fa' ? (
                <>
                  <span>حسابیار صوتی</span>
                  <span className="text-xs font-normal text-slate-400 dark:text-slate-400 leading-none">
                    (هوشمند)
                  </span>
                </>
              ) : (
                <>
                  <span>Voice Accountant</span>
                  <span className="text-xs font-normal text-slate-400 leading-none">
                    (Smart)
                  </span>
                </>
              )}
            </h1>
            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20">
              آزمایشی
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            {language === 'fa' ? 'ثبت و مدیریت مالی صوتی با هوش مصنوعی' : 'Voice-Driven Financial AI Assistant'}
          </p>
        </div>
      </div>

      {/* Quick Actions & Settings */}
      <div className="flex items-center gap-1.5">
        {/* Currency Selector Pill */}
        <select
          value={currency}
          onChange={(e) => setCurrency(e.target.value as CurrencyType)}
          className={`text-xs px-2 py-1 rounded-lg border focus:outline-none transition-colors cursor-pointer ${
            darkMode
              ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
              : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
          }`}
          title="واحد پول"
        >
          <option value="TOMAN">تومان</option>
          <option value="RIAL">ریال</option>
          <option value="USD">USD ($)</option>
        </select>

        {/* Language Toggle */}
        <button
          onClick={() => setLanguage(language === 'fa' ? 'en' : 'fa')}
          className={`text-xs px-2 py-1 rounded-lg border font-semibold transition-colors ${
            darkMode
              ? 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
              : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
          }`}
          title="تغییر زبان"
        >
          {language === 'fa' ? 'فا' : 'EN'}
        </button>

        {/* Dark Mode Toggle */}
        <button
          onClick={() => setDarkMode((prev) => !prev)}
          className={`p-2 rounded-xl transition-colors ${
            darkMode
              ? 'bg-slate-800 text-amber-400 hover:bg-slate-700'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
          title={darkMode ? 'حالت روشن' : 'حالت تاریک'}
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Reset / Refresh */}
        <button
          onClick={onRefresh}
          className={`p-2 rounded-xl transition-colors ${
            darkMode
              ? 'bg-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-700'
              : 'bg-slate-100 text-slate-500 hover:text-slate-800 hover:bg-slate-200'
          }`}
          title="بروزرسانی داده‌ها"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
