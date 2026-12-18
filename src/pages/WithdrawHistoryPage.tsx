import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, Copy, LayoutGrid, Wallet } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePlatform } from '../context/PlatformContext';
import { TransactionStatus, TransactionType, WithdrawMethod } from '../types/platform';

type WithdrawMethodFilter = 'All' | 'E-Wallet' | 'USDT';
type StatusFilter = 'All' | 'Completed' | 'Processing';

export const WithdrawHistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const { transactions, showToast } = usePlatform();

  const [methodFilter, setMethodFilter] = useState<WithdrawMethodFilter>('All');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [dateFilter, setDateFilter] = useState<string>('Choose a date');

  const withdrawRecords = useMemo(() => {
    const userWithdraws = transactions.filter((t) => t.type === TransactionType.WITHDRAW);
    const todayStr = new Date().toISOString().slice(0, 10);
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterdayStr = yesterdayDate.toISOString().slice(0, 10);
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);

    return userWithdraws.filter((tx) => {
      if (methodFilter === 'E-Wallet') {
        const isUsdt = tx.method.toLowerCase().includes('usdt');
        if (isUsdt) return false;
      } else if (methodFilter === 'USDT') {
        if (!tx.method.toLowerCase().includes('usdt')) return false;
      }

      if (statusFilter === 'Completed' && tx.status !== TransactionStatus.COMPLETED) {
        return false;
      }
      if (statusFilter === 'Processing' && tx.status !== TransactionStatus.PENDING) {
        return false;
      }
      if (dateFilter === 'Today' && !tx.timestamp.startsWith(todayStr)) {
        return false;
      }
      if (dateFilter === 'Yesterday' && !tx.timestamp.startsWith(yesterdayStr)) {
        return false;
      }
      if (dateFilter === 'Last 7 days') {
        const parsed = new Date(tx.timestamp.replace(' ', 'T'));
        if (!Number.isNaN(parsed.getTime()) && parsed < weekAgo) {
          return false;
        }
      }
      return true;
    });
  }, [transactions, methodFilter, statusFilter, dateFilter]);

  const handleCopyOrder = (orderNo: string) => {
    navigator.clipboard?.writeText(orderNo).catch(() => {});
    showToast(`Copied Order Number: ${orderNo}`, 'success');
  };

  return (
    <div className="min-h-screen bg-[#060A1F] text-slate-100 pb-8">
      <header className="sticky top-0 z-30 bg-[#0B1238] text-white border-b border-[#1D2C73]">
        <div className="max-w-4xl mx-auto h-[50px] px-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="l7-back-btn"
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.75] text-white -ml-0.5" />
          </button>
          <h1 className="text-[17px] font-medium text-white">Withdrawal history</h1>
          <span className="w-10" aria-hidden="true" />
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-3.5 pt-3 space-y-3">
        {/* Method Filter Tabs: All / E-Wallet / USDT matching WA0018 */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setMethodFilter('All')}
            className={`px-3 py-2.5 rounded-lg text-[13px] font-medium flex items-center justify-center gap-2 cursor-pointer border ${
              methodFilter === 'All'
                ? 'bg-gradient-to-r from-[#F2C94C] to-[#DB9F1D] text-white font-semibold border-[#FFE48A]/50 shadow-sm'
                : 'bg-[#0C1338] text-[#DCE7FF] border-[#1D2C73]'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            <span>All</span>
          </button>

          <button
            type="button"
            onClick={() => setMethodFilter('E-Wallet')}
            className={`px-3 py-2.5 rounded-lg text-[13px] font-medium flex items-center justify-center gap-2 cursor-pointer border ${
              methodFilter === 'E-Wallet'
                ? 'bg-gradient-to-r from-[#F2C94C] to-[#DB9F1D] text-white font-semibold border-[#FFE48A]/50 shadow-sm'
                : 'bg-[#0C1338] text-[#DCE7FF] border-[#1D2C73]'
            }`}
          >
            <span className="w-5 h-5 rounded bg-[#2563EB] flex items-center justify-center shrink-0">
              <Wallet className="w-3.5 h-3.5 text-[#FFD13B]" />
            </span>
            <span>E-Wallet</span>
          </button>

          <button
            type="button"
            onClick={() => setMethodFilter('USDT')}
            className={`px-3 py-2.5 rounded-lg text-[13px] font-medium flex items-center justify-center gap-2 cursor-pointer border ${
              methodFilter === 'USDT'
                ? 'bg-gradient-to-r from-[#F2C94C] to-[#DB9F1D] text-white font-semibold border-[#FFE48A]/50 shadow-sm'
                : 'bg-[#0C1338] text-[#DCE7FF] border-[#1D2C73]'
            }`}
          >
            <img
              src="/assets/icons/pay_usdt.png"
              alt=""
              aria-hidden="true"
              className="w-5 h-5 rounded-full object-cover shrink-0"
            />
            <span>{WithdrawMethod.USDT}</span>
          </button>
        </div>

        {/* Status & Date Filter Dropdown Row */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="w-full appearance-none rounded-lg bg-[#0C1338] border border-[#1D2C73] px-3.5 py-2.5 text-[13.5px] text-slate-200 focus:outline-none cursor-pointer"
            >
              <option value="All">All</option>
              <option value="Completed">Completed</option>
              <option value="Processing">Processing</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8B98C7]" />
          </div>

          <div className="relative">
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full appearance-none rounded-lg bg-[#0C1338] border border-[#1D2C73] px-3.5 py-2.5 text-[13.5px] text-slate-200 focus:outline-none cursor-pointer"
            >
              <option value="Choose a date">Choose a date</option>
              <option value="Today">Today</option>
              <option value="Yesterday">Yesterday</option>
              <option value="Last 7 days">Last 7 days</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8B98C7]" />
          </div>
        </div>

        {/* Withdrawal Cards */}
        {withdrawRecords.length === 0 ? (
          <div className="rounded-xl bg-[#0C1338] border border-[#1D2C73] p-10 text-center space-y-2">
            <img
              src="/assets/icons/empty_scroll_grey.png"
              alt="No withdrawal history"
              className="w-40 mx-auto object-contain opacity-80"
            />
            <div className="text-xs text-[#9BA8D6]">No withdrawal records found</div>
          </div>
        ) : (
          <div className="space-y-3">
            {withdrawRecords.map((tx) => {
              const isCompleted = tx.status === TransactionStatus.COMPLETED;
              const displayType = tx.method.toLowerCase().includes('usdt') ? 'USDT' : 'E-Wallet';
              return (
                <div
                  key={tx.id}
                  className="rounded-xl bg-[#0C1338] border border-[#1D2C73] p-4 shadow-md space-y-3"
                >
                  <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
                    <span className="rounded-md bg-[#F05252] px-4 py-1 text-[13px] font-medium text-white">
                      Withdraw
                    </span>
                    <span
                      className={`text-[14px] font-medium ${
                        isCompleted ? 'text-[#25C16F]' : 'text-[#FFD13B]'
                      }`}
                    >
                      {isCompleted ? 'Completed' : 'Processing'}
                    </span>
                  </div>

                  <div className="space-y-2 text-[13.5px]">
                    <div className="flex items-center justify-between">
                      <span className="text-[#9BA8D6]">Balance</span>
                      <span className="font-mono-num font-semibold text-[#FFD13B]">
                        ৳
                        {tx.amount.toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[#9BA8D6]">Type</span>
                      <span className="text-slate-200">{displayType}</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[#9BA8D6]">Time</span>
                      <span className="font-mono-num text-slate-200">{tx.timestamp}</span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#9BA8D6] shrink-0">Order number</span>
                      <div className="flex items-center gap-1.5 font-mono-num text-slate-200 min-w-0">
                        <span className="truncate">{tx.id}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyOrder(tx.id)}
                          aria-label="Copy order number"
                          className="p-1 -mr-1 text-[#38BDF8] hover:text-white cursor-pointer shrink-0"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#9BA8D6]">Remarks</span>
                      <span className="text-slate-300 text-[12.5px]">{tx.remark || ''}</span>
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
