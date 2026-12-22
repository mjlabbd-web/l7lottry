import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePlatform } from '../context/PlatformContext';
import { TransactionRecord, TransactionType } from '../types/platform';

type TxCategoryFilter =
  | 'All'
  | 'Deposit'
  | 'Withdraw'
  | 'Betting'
  | 'Game Win'
  | 'One-Click rebate'
  | 'Commission'
  | 'Salary'
  | 'Bonus'
  | 'Gift'
  | 'Game moved out';

function classifyTransaction(tx: TransactionRecord): {
  title: string;
  filterKey: TxCategoryFilter;
  isDebit: boolean;
} {
  const method = String(tx.method || '');
  const note = String(tx.note || '');
  const lower = `${method} ${note}`.toLowerCase();

  if (tx.type === TransactionType.DEPOSIT) {
    return { title: 'Deposit', filterKey: 'Deposit', isDebit: false };
  }
  if (tx.type === TransactionType.WITHDRAW) {
    return { title: 'Withdraw', filterKey: 'Withdraw', isDebit: true };
  }
  if (lower.includes('salary')) {
    return { title: 'Salary', filterKey: 'Salary', isDebit: false };
  }
  if (lower.includes('gift code') || lower.includes('gift')) {
    return { title: 'Gift bonus', filterKey: 'Gift', isDebit: false };
  }
  if (lower.includes('12h auto rebate') || lower.includes('commission')) {
    return { title: 'One-Click rebate', filterKey: 'Commission', isDebit: false };
  }
  if (lower.includes('one-click rebate') || lower.includes('rebate')) {
    return { title: 'One-Click rebate', filterKey: 'One-Click rebate', isDebit: false };
  }
  if (tx.type === TransactionType.BONUS) {
    return { title: method || 'Bonus', filterKey: 'Bonus', isDebit: false };
  }
  if (lower.includes('moved out')) {
    return { title: 'Game moved out', filterKey: 'Game moved out', isDebit: false };
  }
  if (tx.type === TransactionType.BET) {
    return { title: 'Game betting', filterKey: 'Betting', isDebit: true };
  }
  if (tx.type === TransactionType.WIN) {
    return { title: 'Game win', filterKey: 'Game Win', isDebit: false };
  }
  return { title: method || tx.type || 'Transaction', filterKey: 'All', isDebit: false };
}

export const TransactionHistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const { transactions } = usePlatform();

  const [typeFilter, setTypeFilter] = useState<TxCategoryFilter>('All');
  const [dateFilter, setDateFilter] = useState<string>('Choose a date');

  const filtered = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().slice(0, 10);
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const monthAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;

    return transactions.filter((tx) => {
      const info = classifyTransaction(tx);
      if (typeFilter !== 'All') {
        if (typeFilter === 'One-Click rebate') {
          if (info.filterKey !== 'One-Click rebate' && info.filterKey !== 'Commission') return false;
        } else if (typeFilter === 'Bonus') {
          if (
            info.filterKey !== 'Bonus' &&
            info.filterKey !== 'Gift' &&
            info.filterKey !== 'Salary' &&
            info.filterKey !== 'Commission' &&
            info.filterKey !== 'One-Click rebate'
          ) {
            return false;
          }
        } else if (info.filterKey !== typeFilter) {
          return false;
        }
      }

      const ts = String(tx.timestamp || '');
      if (dateFilter === 'Today' && !ts.startsWith(todayStr)) return false;
      if (dateFilter === 'Yesterday' && !ts.startsWith(yesterdayStr)) return false;
      if (dateFilter === 'Last 7 days' || dateFilter === 'Last 30 days') {
        const parsed = Date.parse(ts.replace(' ', 'T'));
        if (Number.isFinite(parsed)) {
          const cutoff = dateFilter === 'Last 7 days' ? weekAgo : monthAgo;
          if (parsed < cutoff) return false;
        }
      }
      return true;
    });
  }, [transactions, typeFilter, dateFilter]);

  return (
    <div className="min-h-screen bg-[#F3F6FB] text-[#0B1F5C] pb-10">
      {/* Website Navy/Crimson Header */}
      <header className="sticky top-0 z-30 coral-gradient text-white border-b-2 border-[#E60012]">
        <div className="max-w-4xl mx-auto h-[50px] px-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="l7-back-btn"
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.75] text-white -ml-0.5" />
          </button>
          <h1 className="text-[17px] font-semibold text-white">Transaction history</h1>
          <span className="w-10" aria-hidden="true" />
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-3 pt-3 space-y-3">
        {/* Two Dropdown Filters: All & Choose a date */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="relative">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as TxCategoryFilter)}
              className="w-full appearance-none rounded-lg bg-white border border-slate-200 px-3.5 py-2.5 pr-9 text-[13.5px] font-medium text-[#061852] shadow-xs focus:outline-none focus:border-[#061852] cursor-pointer"
            >
              <option value="All">All</option>
              <option value="Deposit">Deposit</option>
              <option value="Withdraw">Withdraw</option>
              <option value="Betting">Betting</option>
              <option value="Game Win">Game Win</option>
              <option value="One-Click rebate">One-Click rebate</option>
              <option value="Commission">Commission (12h)</option>
              <option value="Salary">Salary</option>
              <option value="Bonus">Bonus (All)</option>
              <option value="Gift">Gift Code</option>
              <option value="Game moved out">Game moved out</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          </div>

          <div className="relative">
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full appearance-none rounded-lg bg-white border border-slate-200 px-3.5 py-2.5 pr-9 text-[13.5px] font-medium text-[#061852] shadow-xs focus:outline-none focus:border-[#061852] cursor-pointer"
            >
              <option value="Choose a date">Choose a date</option>
              <option value="Today">Today</option>
              <option value="Yesterday">Yesterday</option>
              <option value="Last 7 days">Last 7 days</option>
              <option value="Last 30 days">Last 30 days</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          </div>
        </div>

        {/* Website-Themed Transaction Cards matching screenshot structure */}
        {filtered.length === 0 ? (
          <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-10 text-center space-y-2">
            <img
              src="/assets/icons/empty_scroll_grey.png"
              alt="No transactions"
              className="w-40 mx-auto object-contain opacity-80"
            />
            <div className="text-xs text-slate-500">No transaction records found</div>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((tx) => {
              const info = classifyTransaction(tx);
              const amt = Number(tx.receivedAmount ?? tx.amount ?? 0);
              const noteText = String(tx.remark || tx.note || '').trim();
              const isRejected = tx.status === 'Rejected';
              return (
                <div
                  key={tx.id}
                  className="rounded-xl bg-white overflow-hidden shadow-sm border border-slate-200"
                >
                  {/* Deep Navy Header matching website theme */}
                  <div className="bg-gradient-to-r from-[#061852] to-[#0A2982] border-b-2 border-[#E60012] px-4 py-2.5 flex items-center justify-between gap-2">
                    <span className="text-[15px] font-bold text-white tracking-tight">
                      {info.title}
                    </span>
                    {tx.status && tx.status !== 'Completed' && (
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          isRejected
                            ? 'bg-[#E60012] text-white'
                            : 'bg-amber-400 text-[#061852]'
                        }`}
                      >
                        {tx.status}
                      </span>
                    )}
                  </div>

                  {/* Detail / Time / Balance Rows */}
                  <div className="p-3 space-y-1.5 text-[13.5px]">
                    <div className="flex items-center justify-between gap-3 rounded-md bg-[#F3F6FB] px-3 py-2">
                      <span className="text-slate-500 shrink-0">Detail</span>
                      <span className="text-[#061852] font-medium text-right truncate">
                        {tx.method || info.title}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 rounded-md bg-[#F3F6FB] px-3 py-2">
                      <span className="text-slate-500 shrink-0">Time</span>
                      <span className="font-mono-num text-[#0B1F5C] text-right">
                        {tx.timestamp}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 rounded-md bg-[#F3F6FB] px-3 py-2">
                      <span className="text-slate-500 shrink-0">Balance</span>
                      <span
                        className={`font-mono-num font-bold text-[15px] ${
                          isRejected
                            ? 'text-slate-400 line-through'
                            : info.isDebit
                              ? 'text-[#E60012]'
                              : 'text-[#059669]'
                        }`}
                      >
                        {info.isDebit ? '-' : ''}৳
                        {amt.toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>

                    {/* Bottom note/remark box */}
                    <div className="rounded-md bg-[#F3F6FB] border border-slate-200/80 px-3 py-2.5 min-h-[40px] text-[11.5px] text-slate-600 break-words">
                      {noteText ? noteText : ''}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
