import React from 'react';
import { MessageSquare, PieChart, Users, Receipt, Settings } from 'lucide-react';
import { AppTab } from '../types';

interface BottomNavProps {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  darkMode: boolean;
  debtBadgeCount?: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  setActiveTab,
  darkMode,
  debtBadgeCount = 0
}) => {
  const tabs: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'chat', label: 'گفتگو', icon: MessageSquare },
    { id: 'reports', label: 'گزارشات', icon: PieChart },
    { id: 'debts', label: 'طلب و بدهی', icon: Users },
    { id: 'transactions', label: 'تراکنش‌ها', icon: Receipt },
    { id: 'settings', label: 'پشتیبان', icon: Settings },
  ];

  return (
    <nav className={`border-t px-2 py-1.5 flex items-center justify-around transition-colors z-20 ${
      darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
    }`}>
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;

        return (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`relative flex flex-col items-center justify-center px-3 py-1.5 rounded-xl transition-all ${
              isActive
                ? 'text-blue-500 font-semibold scale-105'
                : darkMode
                ? 'text-slate-400 hover:text-slate-200'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <div className="relative">
              <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5px]' : 'stroke-2'}`} />
              {tab.id === 'debts' && debtBadgeCount > 0 && (
                <span className="absolute -top-1.5 -right-2 bg-amber-500 text-slate-950 font-bold text-[10px] w-4 h-4 rounded-full flex items-center justify-center border-2 border-slate-900">
                  {debtBadgeCount}
                </span>
              )}
            </div>
            <span className="text-[11px] mt-1 tracking-tight">{tab.label}</span>
            {isActive && (
              <span className="absolute bottom-0 w-8 h-0.5 bg-blue-500 rounded-full" />
            )}
          </button>
        );
      })}
    </nav>
  );
};
