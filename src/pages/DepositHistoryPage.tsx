import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, Copy, LayoutGrid } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePlatform } from '../context/PlatformContext';
import { DepositMethod, TransactionStatus, TransactionType } from '../types/platform';

type MethodFilter = 'All' | 'Nagad' | 'bKash' | 'USDT';
type StatusFilter = 'All' | 'Approved' | 'Pending' | 'Rejected';

export const DepositHistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const { transactions, showToast } = usePlatform();

  const [methodFilter, setMethodFilter] = useState<MethodFilter>('All');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [dateFilter, setDateFilter] = useState<string>('Choose a date');

  const depositRecords = useMemo(() => {
    const userDeposits = transactions.filter((t) => t.type === TransactionType.DEPOSIT);
    const todayStr = new Date().toISOString().slice(0, 10);
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterdayStr = yesterdayDate.toISOString().slice(0, 10);
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);

    return userDeposits.filter((tx) => {
      if (
        methodFilter !== 'All' &&
        !tx.method.toLowerCase().includes(methodFilter.toLowerCase()) &&
        !(tx.channel || '').toLowerCase().includes(methodFilter.toLowerCase())
      ) {
        return false;
      }
      if (statusFilter === 'Approved' && tx.status !== TransactionStatus.COMPLETED) {
        return false;
      }
      if (statusFilter === 'Pending' && tx.status !== TransactionStatus.PENDING) {
        return false;
      }
      if (statusFilter === 'Rejected' && tx.status !== TransactionStatus.REJECTED) {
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
    <div className="min-h-screen bg-[#F3F6FB] text-[#0B1F5C] pb-8">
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
          <h1 className="text-[17px] font-medium text-white">Deposit history</h1>
          <span className="w-10" aria-hidden="true" />
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-3.5 pt-3 space-y-3">
        {/* Payment Method Filter Row */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar">
          <button
            type="button"
            onClick={() => setMethodFilter('All')}
            className={`shrink-0 px-4 py-2 rounded-lg text-[13px] font-medium flex items-center gap-2 cursor-pointer border ${
              methodFilter === 'All'
                ? 'l7-cta-gradient text-white font-semibold border-[#E60012] shadow-sm'
                : 'bg-white text-[#061852] border-slate-200'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            <span>All</span>
          </button>

          <button
            type="button"
            onClick={() => setMethodFilter('Nagad')}
            className={`shrink-0 px-3.5 py-2 rounded-lg text-[13px] font-medium flex items-center gap-2 cursor-pointer border ${
              methodFilter === 'Nagad'
                ? 'l7-cta-gradient text-white font-semibold border-[#E60012] shadow-sm'
                : 'bg-white text-[#061852] border-slate-200'
            }`}
          >
            <img
              src="/assets/icons/pay_nagad.png"
              alt=""
              aria-hidden="true"
              className="w-5 h-5 rounded-full object-cover bg-white"
            />
            <span>Nagad</span>
          </button>

          <button
            type="button"
            onClick={() => setMethodFilter('bKash')}
            className={`shrink-0 px-3.5 py-2 rounded-lg text-[13px] font-medium flex items-center gap-2 cursor-pointer border ${
              methodFilter === 'bKash'
                ? 'l7-cta-gradient text-white font-semibold border-[#E60012] shadow-sm'
                : 'bg-white text-[#061852] border-slate-200'
            }`}
          >
            <img
              src="/assets/icons/pay_bkash.png"
              alt=""
              aria-hidden="true"
              className="w-5 h-5 rounded-full object-cover"
            />
            <span>bKash</span>
          </button>

          <button
            type="button"
            onClick={() => setMethodFilter('USDT')}
            className={`shrink-0 px-3.5 py-2 rounded-lg text-[13px] font-medium flex items-center gap-2 cursor-pointer border ${
              methodFilter === 'USDT'
                ? 'l7-cta-gradient text-white font-semibold border-[#E60012] shadow-sm'
                : 'bg-white text-[#061852] border-slate-200'
            }`}
          >
            <img
              src="/assets/icons/pay_usdt.png"
              alt=""
              aria-hidden="true"
              className="w-5 h-5 rounded-full object-cover"
            />
            <span>{DepositMethod.USDT}</span>
          </button>
        </div>

        {/* Status & Date Filter Dropdown Row */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="w-full appearance-none rounded-lg bg-white border border-slate-200 px-3.5 py-2.5 text-[13.5px] text-[#061852] focus:outline-none focus:border-[#061852] cursor-pointer"
            >
              <option value="All">All</option>
              <option value="Approved">Approved</option>
              <option value="Pending">Pending</option>
              <option value="Rejected">Rejected</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          </div>

          <div className="relative">
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full appearance-none rounded-lg bg-white border border-slate-200 px-3.5 py-2.5 text-[13.5px] text-[#061852] focus:outline-none focus:border-[#061852] cursor-pointer"
            >
              <option value="Choose a date">Choose a date</option>
              <option value="Today">Today</option>
              <option value="Yesterday">Yesterday</option>
              <option value="Last 7 days">Last 7 days</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          </div>
        </div>

        {/* Deposit Cards */}
        {depositRecords.length === 0 ? (
          <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-10 text-center space-y-2">
            <img
              src="/assets/icons/empty_scroll_grey.png"
              alt="No deposit history"
              className="w-40 mx-auto object-contain opacity-80"
            />
            <div className="text-xs text-slate-500">No deposit records found</div>
          </div>
        ) : (
          <div className="space-y-3">
            {depositRecords.map((tx) => {
              const isCompleted = tx.status === TransactionStatus.COMPLETED;
              const isRejected = tx.status === TransactionStatus.REJECTED;
              return (
                <div
                  key={tx.id}
                  className="rounded-xl bg-white border border-slate-200 p-4 shadow-sm space-y-3"
                >
                  <div className="flex items-center justify-between pb-2.5 border-b border-slate-200">
                    <span className="rounded-md bg-[#059669] px-4 py-1 text-[13px] font-medium text-white">
                      Deposit
                    </span>
                    <span
                      className={`text-[13px] font-bold px-2.5 py-0.5 rounded-md border ${
                        isCompleted
                          ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                          : isRejected
                            ? 'text-rose-700 bg-rose-50 border-rose-200'
                            : 'text-amber-700 bg-amber-50 border-amber-200'
                      }`}
                    >
                      {isCompleted ? 'Approved' : isRejected ? 'Rejected' : 'Pending'}
                    </span>
                  </div>

                  <div className="space-y-2 text-[13.5px]">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Order amount</span>
                      <span className="font-mono-num font-bold text-[#061852]">
                        ৳
                        {tx.amount.toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>

                    {typeof tx.receivedAmount === 'number' && (
                      <div className="rounded-lg bg-[#F3F6FB] border border-slate-200 px-3 py-2 flex items-center justify-between">
                        <span className="text-slate-500 text-[13px]">You get</span>
                        <span className="inline-flex items-center gap-1 font-mono-num font-semibold text-[#059669]">
                          ৳
                          {tx.receivedAmount.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                          <ChevronDown className="w-3.5 h-3.5 opacity-80" />
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Type</span>
                      <span className="text-[#061852] font-medium">{tx.channel || tx.method}</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Time</span>
                      <span className="font-mono-num text-[#0B1F5C]">{tx.timestamp}</span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 shrink-0">Order number</span>
                      <div className="flex items-center gap-1.5 font-mono-num text-[#0B1F5C] min-w-0">
                        <span className="truncate">{tx.id}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyOrder(tx.id)}
                          aria-label="Copy order number"
                          className="p-1 -mr-1 text-[#E60012] hover:text-[#061852] cursor-pointer shrink-0"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {tx.remark && (
                      <div
                        className={`rounded-lg border px-3 py-2 text-[12.5px] leading-snug ${
                          isRejected
                            ? 'bg-rose-50 border-rose-200 text-rose-800'
                            : isCompleted
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : 'bg-amber-50 border-amber-200 text-amber-800'
                        }`}
                      >
                        <div className="text-[11px] font-bold opacity-80 mb-0.5">
                          Admin Note
                        </div>
                        <div className="font-medium break-words">{tx.remark}</div>
                      </div>
                    )}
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
