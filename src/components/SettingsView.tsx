import React, { useState } from 'react';
import {
  Send,
  Download,
  Upload,
  Settings,
  Bot,
  HelpCircle,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Sun,
  Moon,
  Coins,
  ShieldCheck,
  Smartphone,
  Mail,
  User,
  ShieldAlert,
  Copyright
} from 'lucide-react';
import { TelegramSettings, CurrencyType } from '../types';
import {
  downloadBackupFile,
  importBackupJSON,
  sendBackupToTelegramBot,
  saveTelegramSettings,
  exportBackupJSON
} from '../lib/db';

interface SettingsViewProps {
  telegramSettings: TelegramSettings;
  setTelegramSettings: React.Dispatch<React.SetStateAction<TelegramSettings>>;
  currency: CurrencyType;
  setCurrency: (c: CurrencyType) => void;
  darkMode: boolean;
  setDarkMode: (val: boolean | ((prev: boolean) => boolean)) => void;
  onResetData: () => void;
  onReload: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  telegramSettings,
  setTelegramSettings,
  currency,
  setCurrency,
  darkMode,
  setDarkMode,
  onResetData,
  onReload
}) => {
  const [isSendingTelegram, setIsSendingTelegram] = useState(false);
  const [telegramStatusMsg, setTelegramStatusMsg] = useState<{ success: boolean; text: string } | null>(null);
  const [importStatusMsg, setImportStatusMsg] = useState<{ success: boolean; text: string } | null>(null);
  const [showResetConfirmModal, setShowResetConfirmModal] = useState(false);
  const [resetDoneMsg, setResetDoneMsg] = useState(false);

  const handleSaveTelegramConfig = (e: React.FormEvent) => {
    e.preventDefault();
    saveTelegramSettings(telegramSettings);
    setTelegramStatusMsg({
      success: true,
      text: 'تنظیمات ربات تلگرام ذخیره شد! ✅'
    });
    setTimeout(() => setTelegramStatusMsg(null), 3000);
  };

  const handleSendTelegramNow = async () => {
    setIsSendingTelegram(true);
    setTelegramStatusMsg(null);

    const result = await sendBackupToTelegramBot(telegramSettings);
    setIsSendingTelegram(false);
    setTelegramStatusMsg({
      success: result.success,
      text: result.message
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        const ok = importBackupJSON(content);
        if (ok) {
          setImportStatusMsg({
            success: true,
            text: 'فایل پشتیبان با موفقیت بازیابی شد! 🔄'
          });
          onReload();
        } else {
          setImportStatusMsg({
            success: false,
            text: 'ساختار فایل پشتیبان نامعتبر است.'
          });
        }
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className={`p-4 space-y-5 overflow-y-auto h-full ${darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-800'}`}>
      {/* Telegram Backup Integration Card */}
      <div className={`p-5 rounded-3xl border space-y-4 ${
        darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center justify-between border-b pb-3 border-slate-800/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center">
              <Send className="w-5 h-5 rotate-180" />
            </div>
            <div>
              <h3 className="font-bold text-sm">پشتیبان‌گیری خودکار و دستی به تلگرام</h3>
              <p className="text-[11px] text-slate-400">ارسال فایل پشتیبان به Saved Messages یا چت تلگرام</p>
            </div>
          </div>
        </div>

        {telegramStatusMsg && (
          <div className={`p-3 rounded-2xl text-xs flex items-center gap-2 ${
            telegramStatusMsg.success ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
          }`}>
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{telegramStatusMsg.text}</span>
          </div>
        )}

        <form onSubmit={handleSaveTelegramConfig} className="space-y-3 text-xs">
          <div>
            <label className="text-slate-400 font-medium block mb-1">
              توکن ربات تلگرام (Bot Token):
            </label>
            <input
              type="text"
              value={telegramSettings.botToken}
              onChange={(e) => setTelegramSettings({ ...telegramSettings, botToken: e.target.value })}
              placeholder="مثلاً: 123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ..."
              className={`w-full px-3.5 py-2.5 rounded-2xl border ${
                darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
              }`}
            />
          </div>

          <div>
            <label className="text-slate-400 font-medium block mb-1">
              شناسه چت تلگرام (Chat ID):
            </label>
            <input
              type="text"
              value={telegramSettings.chatId}
              onChange={(e) => setTelegramSettings({ ...telegramSettings, chatId: e.target.value })}
              placeholder="مثلاً: 987654321..."
              className={`w-full px-3.5 py-2.5 rounded-2xl border ${
                darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
              }`}
            />
          </div>

          {telegramSettings.lastBackupTime && (
            <p className="text-[10px] text-slate-400">
              آخرین ارسال موفق: {new Date(telegramSettings.lastBackupTime).toLocaleString('fa-IR')}
            </p>
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 font-medium hover:bg-slate-800"
            >
              ذخیره تنظیمات
            </button>

            <button
              type="button"
              onClick={handleSendTelegramNow}
              disabled={isSendingTelegram}
              className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold flex items-center gap-1.5 shadow-md disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5 rotate-180" />
              <span>{isSendingTelegram ? 'در حال ارسال...' : 'ارسال مستقیم پشتیبان'}</span>
            </button>
          </div>
        </form>

        {/* Telegram Instructions Box */}
        <div className={`p-3 rounded-2xl border text-[11px] space-y-1.5 ${
          darkMode ? 'bg-slate-950/60 border-slate-800 text-slate-400' : 'bg-slate-100 border-slate-200 text-slate-600'
        }`}>
          <span className="font-bold flex items-center gap-1 text-blue-400">
            <HelpCircle className="w-3.5 h-3.5" />
            راهنمای دریافت توکن و چت آی‌دی تلگرام:
          </span>
          <ol className="list-decimal list-inside space-y-0.5 pr-2">
            <li>در تلگرام به ربات <strong>@BotFather</strong> پیام دهید و یک ربات بسازید تا توکن را بگیرید.</li>
            <li>به ربات ساخت‌شده خود پیام شروع (<code>/start</code>) بفرستید.</li>
            <li>از ربات <strong>@userinfobot</strong> آی‌دی عددی خود (Chat ID) را دریافت کرده و اینجا وارد کنید.</li>
          </ol>
        </div>
      </div>

      {/* Local JSON Export & Restore Card */}
      <div className={`p-5 rounded-3xl border space-y-4 ${
        darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center gap-2.5 border-b pb-3 border-slate-800/60">
          <div className="w-9 h-9 rounded-2xl bg-blue-500/10 text-blue-400 flex items-center justify-center">
            <Download className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm">دانلود و بازیابی محلی فایل پشتیبان</h3>
            <p className="text-[11px] text-slate-400">ذخیره کامل اطلاعات رو هارد یا بازگردانی فایل JSON</p>
          </div>
        </div>

        {importStatusMsg && (
          <div className={`p-3 rounded-2xl text-xs flex items-center gap-2 ${
            importStatusMsg.success ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'
          }`}>
            <span>{importStatusMsg.text}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={downloadBackupFile}
            className="p-3 rounded-2xl border border-blue-500/30 bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 font-bold text-xs flex flex-col items-center gap-1.5 transition-all"
          >
            <Download className="w-5 h-5" />
            <span>دانلود فایل JSON</span>
          </button>

          <label className="p-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 font-bold text-xs flex flex-col items-center gap-1.5 cursor-pointer transition-all">
            <Upload className="w-5 h-5" />
            <span>بازیابی فایل پشتیبان</span>
            <input
              type="file"
              accept=".json"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Developer Support & Copyright Notice Card */}
      <div className={`p-5 rounded-3xl border space-y-3.5 ${
        darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center gap-2.5 border-b pb-3 border-slate-800/60">
          <div className="w-9 h-9 rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm">پشتیبانی و اطلاعات سازنده</h3>
            <p className="text-[11px] text-slate-400">اطلاعات توسعه‌دهنده، ارتباط و حقوق مالکیت معنوی</p>
          </div>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-800/40 border border-slate-800">
            <span className="text-slate-400 flex items-center gap-1.5 font-medium">
              <User className="w-4 h-4 text-cyan-400" />
              توسعه‌دهنده و صاحب اثر:
            </span>
            <span className="font-bold text-slate-200">سعید عظیم</span>
          </div>

          <div className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-800/40 border border-slate-800">
            <span className="text-slate-400 flex items-center gap-1.5 font-medium">
              <Mail className="w-4 h-4 text-blue-400" />
              ایمیل پشتیبانی:
            </span>
            <a
              href="mailto:hamiadliran@gmail.com"
              className="font-mono text-xs font-semibold text-cyan-400 hover:underline dir-ltr"
            >
              hamiadliran@gmail.com
            </a>
          </div>

          <div className={`p-3 rounded-2xl border text-[11px] leading-relaxed space-y-1 ${
            darkMode ? 'bg-amber-500/5 border-amber-500/20 text-amber-300/90' : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}>
            <div className="flex items-center gap-1.5 font-bold text-amber-400">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>اخطار کپی‌رایت و حقوق انتشار:</span>
            </div>
            <p className="text-[10px] opacity-90">
              © تمامی حقوق مادی و معنوی این نرم‌افزار متعلق به <strong>سعید عظیم</strong> می‌باشد. هرگونه کپی‌برداری غیرقانونی، انتشار یا مهندسی معکوس بدون مجوز کتبی ممنوع بوده و پیگرد قانونی دارد.
            </p>
          </div>
        </div>
      </div>

      {/* Currency & Theme Preferences */}
      <div className={`p-5 rounded-3xl border space-y-4 ${
        darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        <h3 className="font-bold text-sm flex items-center gap-2">
          <Settings className="w-4 h-4 text-slate-400" />
          تنظیمات ظاهر و واحد پول
        </h3>

        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">واحد پول نمایش:</span>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyType)}
              className={`px-3 py-1.5 rounded-xl border ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'}`}
            >
              <option value="TOMAN">تومان (ایران)</option>
              <option value="RIAL">ریال (ایران)</option>
              <option value="USD">دلار آمریکا ($)</option>
            </select>
          </div>

          <div className="flex items-center justify-between border-t border-slate-800/40 pt-3">
            <span className="text-slate-400">پوسته نرم‌افزار:</span>
            <button
              onClick={() => setDarkMode((prev) => !prev)}
              className="px-3 py-1.5 rounded-xl border border-slate-700 bg-slate-800 text-slate-200 font-medium flex items-center gap-1.5"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-400" />}
              <span>{darkMode ? 'حالت روشن' : 'حالت تاریک'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Reset Data Danger Zone */}
      <div className={`p-5 rounded-3xl border border-rose-500/20 bg-rose-500/5 space-y-3`}>
        <h3 className="font-bold text-sm text-rose-400 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4" />
          بازنشانی و حذف اطلاعات
        </h3>
        <p className="text-xs text-slate-400">
          با زدن این دکمه، تمام تراکنش‌ها و تاریخچه گفتگو پاک شده و نرم‌افزار به حالت اولیه بازمی‌گردد.
        </p>

        {resetDoneMsg && (
          <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>اطلاعات با موفقیت بازنشانی گردید! 🔄</span>
          </div>
        )}

        {!showResetConfirmModal ? (
          <button
            onClick={() => setShowResetConfirmModal(true)}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>پاک‌سازی کامل داده‌ها</span>
          </button>
        ) : (
          <div className={`p-4 rounded-2xl border space-y-3 ${
            darkMode ? 'bg-slate-900 border-rose-500/40' : 'bg-white border-rose-300'
          }`}>
            <p className="text-xs font-bold text-rose-400">
              ⚠️ آیا مطمئن هستید؟ همه داده‌ها و تاریخچه چت پاک خواهد شد!
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  onResetData();
                  setShowResetConfirmModal(false);
                  setResetDoneMsg(true);
                  setTimeout(() => setResetDoneMsg(false), 4000);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition-colors"
              >
                بله، پاک شود
              </button>
              <button
                onClick={() => setShowResetConfirmModal(false)}
                className={`px-4 py-2 rounded-xl border font-bold text-xs ${
                  darkMode ? 'border-slate-700 bg-slate-800 text-slate-300' : 'border-slate-300 bg-slate-100 text-slate-700'
                }`}
              >
                انصراف
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
