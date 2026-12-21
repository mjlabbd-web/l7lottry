import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Plus, RefreshCw, Wallet } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePlatform } from '../context/PlatformContext';
import { BankCardEntry, WithdrawMethod } from '../types/platform';

const WITHDRAW_PRESETS = [100, 500, 2000, 5000, 10000, 15000, 20000, 25000];

export const WithdrawPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    user,
    balance,
    simulateWithdraw,
    refreshBalance,
    showToast,
  } = usePlatform();

  const bankCards: BankCardEntry[] = useMemo(
    () => (Array.isArray(user?.bankCards) ? user!.bankCards! : []),
    [user]
  );

  const requiredTurnover = Number(user?.requiredTurnover ?? 0);
  const completedTurnover = Number(user?.completedTurnover ?? 0);
  const remainingTurnover = Math.max(
    0,
    Number(user?.remainingTurnover ?? Math.max(0, requiredTurnover - completedTurnover))
  );
  const turnoverPct =
    requiredTurnover > 0 ? Math.min(100, Math.round((completedTurnover / requiredTurnover) * 100)) : 100;

  const [selectedProvider, setSelectedProvider] = useState<'BKASH' | 'NAGAD'>(
    bankCards[0]?.provider || 'BKASH'
  );
  const [amountInput, setAmountInput] = useState<string>('');
  const [spinning, setSpinning] = useState(false);

  const activeCard = useMemo(
    () => bankCards.find((c) => c.provider === selectedProvider) || bankCards[0] || null,
    [bankCards, selectedProvider]
  );

  const parsedAmount = Math.max(0, Number(amountInput) || 0);
  const formattedBalance = balance.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const handleRefresh = () => {
    setSpinning(true);
    refreshBalance();
    setTimeout(() => setSpinning(false), 600);
  };

  const handleFillAll = () => {
    if (balance <= 0) {
      setAmountInput('0');
      showToast('No withdrawable balance available', 'info');
      return;
    }
    setAmountInput(balance.toFixed(2));
  };

  const handleWithdraw = () => {
    if (!activeCard) {
      showToast('উত্তোলনের আগে ব্যাংক কার্ড সেটআপ করুন।', 'error');
      navigate('/bank-card');
      return;
    }
    const res = simulateWithdraw(
      parsedAmount,
      WithdrawMethod.EWALLET,
      `${activeCard.provider} · ${activeCard.maskedNumber}`
    );
    if (!res.ok) {
      showToast(res.error || 'Unable to process withdrawal', 'error');
      return;
    }
    setAmountInput('');
  };

  return (
    <div className="min-h-screen bg-[#060A1F] text-slate-100 pb-10">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0B1238] text-white border-b border-[#1D2C73]">
        <div className="max-w-4xl mx-auto h-[52px] px-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="l7-back-btn"
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.75] text-white -ml-0.5" />
          </button>
          <h1 className="text-[17px] font-semibold text-white">Withdraw</h1>
          <button
            type="button"
            onClick={() => navigate('/withdraw-history')}
            className="min-h-[44px] px-1 text-[13px] font-medium text-[#DCE7FF] hover:text-white cursor-pointer"
          >
            Withdrawal history
          </button>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-3.5 pt-3.5 space-y-3.5">
        {/* Golden Available Balance Card */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#F2C94C] via-[#EAB934] to-[#D49B1B] p-4 text-white shadow-lg">
          <div
            className="pointer-events-none absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-white/12"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute right-14 -top-12 w-32 h-32 rounded-full bg-white/8"
            aria-hidden="true"
          />
          <div className="relative flex items-center gap-1.5 text-[13px] font-medium text-white/95">
            <Wallet className="w-4 h-4" />
            <span>Available balance</span>
          </div>
          <div className="relative flex items-center gap-2.5 mt-2">
            <span className="text-[28px] font-extrabold font-mono-num tracking-tight leading-none">
              ৳{formattedBalance}
            </span>
            <button
              type="button"
              onClick={handleRefresh}
              aria-label="Refresh balance"
              className="min-h-[44px] min-w-[44px] -my-2 flex items-center justify-center rounded-full hover:bg-white/15 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 text-white ${spinning ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Bound Bank Card / Setup Prompt Row matching screenshot */}
        {bankCards.length === 0 ? (
          <button
            type="button"
            onClick={() => navigate('/bank-card')}
            className="w-full rounded-2xl bg-[#0C1338] border border-amber-400/50 px-4 py-4 flex items-center justify-between text-left hover:bg-[#131E54] transition-colors cursor-pointer shadow-sm"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl bg-[#2563EB] flex items-center justify-center shrink-0">
                <Wallet className="w-5 h-5 text-[#FFD13B]" />
              </span>
              <div className="space-y-0.5">
                <div className="text-[14.5px] font-extrabold text-amber-300">
                  ব্যাংক কার্ড সেটআপ করুন
                </div>
                <div className="text-[11.5px] text-[#9BA8D6]">
                  উত্তোলন দিতে bKash বা Nagad নাম্বার যুক্ত করুন (সর্বোচ্চ ২টি)
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-amber-300 shrink-0" />
          </button>
        ) : (
          <div className="space-y-2">
            {bankCards.map((card) => {
              const isSelected = activeCard?.provider === card.provider;
              return (
                <button
                  key={card.provider}
                  type="button"
                  onClick={() => setSelectedProvider(card.provider)}
                  className={`w-full rounded-2xl bg-[#0C1338] border px-4 py-3.5 flex items-center justify-between text-left transition-colors cursor-pointer shadow-sm ${
                    isSelected
                      ? 'border-[#F5C518] ring-1 ring-[#F5C518]/40'
                      : 'border-[#1D2C73] hover:bg-[#131E54]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-md bg-[#2563EB] flex items-center justify-center">
                        <Wallet className="w-3.5 h-3.5 text-white" />
                      </span>
                      <span className="text-[14px] font-extrabold text-white tracking-wide">
                        {card.provider}
                      </span>
                      <span className="text-[11px] font-semibold text-[#9BA8D6]">
                        · {card.holderName}
                      </span>
                    </div>
                    <div className="text-[13.5px] font-mono-num text-[#9BA8D6]">
                      {card.maskedNumber}
                    </div>
                  </div>
                  {isSelected ? (
                    <span className="w-6 h-6 rounded-full bg-[#F5C518] flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5 text-white stroke-[3.5]" />
                    </span>
                  ) : (
                    <ChevronRight className="w-4 h-4 text-[#8B98C7] shrink-0" />
                  )}
                </button>
              );
            })}

            {bankCards.length < 2 && (
              <button
                type="button"
                onClick={() => navigate('/bank-card')}
                className="w-full rounded-xl bg-[#080D29] border border-dashed border-[#3454C4] px-3.5 py-2.5 flex items-center justify-center gap-1.5 text-xs font-bold text-[#60C5FF] hover:bg-[#131E54] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>২য় ব্যাংক কার্ড যুক্ত করুন ({bankCards.length}/2)</span>
              </button>
            )}
          </div>
        )}

        {/* Withdrawal Amount Card */}
        <div className="rounded-2xl bg-[#0C1338] border border-[#1D2C73] p-4 shadow-md space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-md bg-[#F59E0B]/20 border border-[#F59E0B]/40 flex items-center justify-center">
              <Wallet className="w-3.5 h-3.5 text-[#FFD13B]" />
            </span>
            <h2 className="text-[15px] font-bold text-white">Withdrawal Amount</h2>
          </div>

          {/* 4x2 Presets */}
          <div className="grid grid-cols-4 gap-2">
            {WITHDRAW_PRESETS.map((amt) => {
              const active = parsedAmount === amt;
              return (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setAmountInput(String(amt))}
                  className={`min-h-[38px] rounded-lg text-[13px] font-bold font-mono-num border transition-colors cursor-pointer ${
                    active
                      ? 'border-[#FFD13B] bg-[#131E54] text-[#FFD13B]'
                      : 'border-[#1D2C73] bg-[#080D29] text-[#F2C94C] hover:bg-[#131E54]'
                  }`}
                >
                  {amt >= 1000 ? `${amt / 1000}K` : amt}
                </button>
              );
            })}
          </div>

          {/* Rounded Pill Amount Input */}
          <div className="rounded-full bg-[#080D29] border border-[#1D2C73] px-4 py-2.5 flex items-center gap-2.5">
            <span className="text-[18px] font-extrabold text-[#F2C94C]">৳</span>
            <input
              type="number"
              min="0"
              placeholder="0"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="w-full bg-transparent text-[15px] font-bold font-mono-num text-[#F2C94C] placeholder:text-[#F2C94C]/65 focus:outline-none"
            />
          </div>

          {/* Balance + All Button + Received Row */}
          <div className="space-y-2.5 text-[12.5px]">
            <div className="flex items-center justify-between">
              <span className="text-[#F2C94C] font-medium">
                Withdrawable balance{' '}
                <span className="font-mono-num font-bold">৳{balance.toFixed(2)}</span>
              </span>
              <button
                type="button"
                onClick={handleFillAll}
                className="min-w-[68px] py-1 px-3 rounded-md border border-[#F2C94C]/70 text-[#F2C94C] text-[12px] font-semibold hover:bg-[#F2C94C]/10 cursor-pointer"
              >
                All
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[#9BA8D6]">Withdrawal amount received</span>
              <span className="font-mono-num font-bold text-[#F2C94C]">
                ৳{parsedAmount.toFixed(2)}
              </span>
            </div>

            <div
              className={`rounded-xl border p-3 space-y-2 mt-1 ${
                remainingTurnover > 0
                  ? 'bg-amber-950/35 border-amber-400/50'
                  : 'bg-[#080D29] border-[#1D2C73]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[12px] font-bold">
                <span className={remainingTurnover > 0 ? 'text-amber-300' : 'text-emerald-400'}>
                  You need To turnover 2x
                </span>
                <span
                  className={
                    remainingTurnover > 0
                      ? 'text-amber-300 font-mono-num'
                      : 'text-emerald-400 font-mono-num'
                  }
                >
                  {remainingTurnover > 0 ? `Remaining: ৳${remainingTurnover.toFixed(2)}` : 'Completed'}
                </span>
              </div>
              <div className="relative w-full h-2.5 rounded-full bg-[#131E54] overflow-hidden">
                <svg
                  className="w-full h-full block"
                  viewBox="0 0 100 10"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <rect
                    x="0"
                    y="0"
                    width={turnoverPct}
                    height="10"
                    rx="5"
                    fill={remainingTurnover > 0 ? '#FBBF24' : '#34D399'}
                  />
                </svg>
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#B8C5EE] font-mono-num">
                <span>Completed: ৳{completedTurnover.toFixed(2)}</span>
                <span>Target: ৳{requiredTurnover.toFixed(2)}</span>
              </div>
              {remainingTurnover > 0 && (
                <p className="text-[11px] text-amber-200/90 leading-snug">
                  ডিপোজিট এর ২× (2x) এবং গিফট কোড এর ১৫× (15x) টার্নওভার সম্পূর্ণ হলেই উত্তোলন করতে পারবেন। বাকি আছে ৳{remainingTurnover.toFixed(2)}।
                </p>
              )}
            </div>
          </div>

          {/* Full-width Withdraw Pill Button */}
          <button
            type="button"
            onClick={handleWithdraw}
            disabled={remainingTurnover > 0}
            className={`w-full min-h-[46px] rounded-full text-[15px] font-semibold transition-all cursor-pointer disabled:cursor-not-allowed ${
              remainingTurnover > 0
                ? 'bg-[#1D254F] text-amber-300/90 border border-amber-500/40'
                : !activeCard
                  ? 'bg-[#1D254F] text-amber-300 border border-amber-400/50'
                  : parsedAmount > 0
                    ? 'l7-cta-gradient text-white shadow-md active:scale-[0.99]'
                    : 'bg-[#1D254F] text-[#8E9BC7] border border-[#2C3B80]'
            }`}
          >
            {remainingTurnover > 0
              ? `You need To turnover 2x (৳${remainingTurnover.toFixed(2)} left)`
              : !activeCard
                ? 'ব্যাংক কার্ড সেটআপ করুন'
                : 'Withdraw'}
          </button>
        </div>
      </div>
    </div>
  );
};
