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
  const [successModalOpen, setSuccessModalOpen] = useState(false);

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
    setSuccessModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#F3F6FB] text-[#0B1F5C] pb-10">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-30 coral-gradient text-white border-b-2 border-[#E60012]">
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
            className="min-h-[44px] px-1 text-[13px] font-medium text-white/90 hover:text-white cursor-pointer"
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

        {/* Bound Bank Card / Setup Prompt Row */}
        {bankCards.length === 0 ? (
          <button
            type="button"
            onClick={() => navigate('/bank-card')}
            className="w-full rounded-2xl bg-white border border-amber-300 px-4 py-4 flex items-center justify-between text-left hover:bg-amber-50/40 transition-colors cursor-pointer shadow-sm"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl bg-[#061852] flex items-center justify-center shrink-0">
                <Wallet className="w-5 h-5 text-[#FBBF24]" />
              </span>
              <div className="space-y-0.5">
                <div className="text-[14.5px] font-extrabold text-amber-700">
                  ব্যাংক কার্ড সেটআপ করুন
                </div>
                <div className="text-[11.5px] text-slate-500">
                  উত্তোলন দিতে bKash বা Nagad নাম্বার যুক্ত করুন (সর্বোচ্চ ২টি)
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-amber-600 shrink-0" />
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
                  className={`w-full rounded-2xl bg-white border px-4 py-3.5 flex items-center justify-between text-left transition-colors cursor-pointer shadow-sm ${
                    isSelected
                      ? 'border-[#E60012] ring-1 ring-[#E60012]/30'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-md bg-[#061852] flex items-center justify-center">
                        <Wallet className="w-3.5 h-3.5 text-white" />
                      </span>
                      <span className="text-[14px] font-extrabold text-[#061852] tracking-wide">
                        {card.provider}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">
                        · {card.holderName}
                      </span>
                    </div>
                    <div className="text-[13.5px] font-mono-num text-slate-500">
                      {card.maskedNumber}
                    </div>
                  </div>
                  {isSelected ? (
                    <span className="w-6 h-6 rounded-full bg-[#E60012] flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5 text-white stroke-[3.5]" />
                    </span>
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </button>
              );
            })}

            {bankCards.length < 2 && (
              <button
                type="button"
                onClick={() => navigate('/bank-card')}
                className="w-full rounded-xl bg-white border border-dashed border-[#061852]/40 px-3.5 py-2.5 flex items-center justify-center gap-1.5 text-xs font-bold text-[#061852] hover:bg-slate-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#E60012]" />
                <span>২য় ব্যাংক কার্ড যুক্ত করুন ({bankCards.length}/2)</span>
              </button>
            )}
          </div>
        )}

        {/* Withdrawal Amount Card */}
        <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-md bg-rose-50 border border-rose-200 flex items-center justify-center">
              <Wallet className="w-3.5 h-3.5 text-[#E60012]" />
            </span>
            <h2 className="text-[15px] font-bold text-[#061852]">Withdrawal Amount</h2>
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
                      ? 'l7-cta-gradient text-white border-[#E60012] shadow-sm'
                      : 'border-slate-200 bg-[#F3F6FB] text-[#061852] hover:border-[#061852]/40'
                  }`}
                >
                  {amt >= 1000 ? `${amt / 1000}K` : amt}
                </button>
              );
            })}
          </div>

          {/* Rounded Pill Amount Input */}
          <div className="rounded-full bg-[#F3F6FB] border border-slate-200 px-4 py-2.5 flex items-center gap-2.5 focus-within:border-[#061852]">
            <span className="text-[18px] font-extrabold text-[#E60012]">৳</span>
            <input
              type="number"
              min="0"
              placeholder="0"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="w-full bg-transparent text-[15px] font-bold font-mono-num text-[#061852] placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          {/* Balance + All Button + Received Row */}
          <div className="space-y-2.5 text-[12.5px]">
            <div className="flex items-center justify-between">
              <span className="text-slate-600 font-medium">
                Withdrawable balance{' '}
                <span className="font-mono-num font-bold text-[#061852]">৳{balance.toFixed(2)}</span>
              </span>
              <button
                type="button"
                onClick={handleFillAll}
                className="min-w-[68px] py-1 px-3 rounded-md border border-[#E60012] text-[#E60012] text-[12px] font-semibold hover:bg-rose-50 cursor-pointer"
              >
                All
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-slate-500">Withdrawal amount received</span>
              <span className="font-mono-num font-bold text-[#059669]">
                ৳{parsedAmount.toFixed(2)}
              </span>
            </div>

            <div
              className={`rounded-xl border p-3 space-y-2 mt-1 ${
                remainingTurnover > 0
                  ? 'bg-amber-50 border-amber-300'
                  : 'bg-emerald-50 border-emerald-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[12px] font-bold">
                <span className={remainingTurnover > 0 ? 'text-amber-800' : 'text-emerald-700'}>
                  Turnover Requirement
                </span>
                <span
                  className={
                    remainingTurnover > 0
                      ? 'text-amber-800 font-mono-num'
                      : 'text-emerald-700 font-mono-num'
                  }
                >
                  {remainingTurnover > 0 ? `Remaining: ৳${remainingTurnover.toFixed(2)}` : 'Completed'}
                </span>
              </div>
              <div className="relative w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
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
                    fill={remainingTurnover > 0 ? '#D97706' : '#059669'}
                  />
                </svg>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-600 font-mono-num">
                <span>Completed: ৳{completedTurnover.toFixed(2)}</span>
                <span>Target: ৳{requiredTurnover.toFixed(2)}</span>
              </div>
              {remainingTurnover > 0 && (
                <p className="text-[11px] text-amber-800 leading-snug">
                  প্রতিটি ডিপোজিটের সমপরিমাণ টার্নওভার (যেমন ৳৫০০ ডিপোজিট = ৳৫০০ বাজি) এবং গিফট কোডের নির্ধারিত টার্নওভার সম্পূর্ণ হলেই উত্তোলন করতে পারবেন। বাকি আছে ৳{remainingTurnover.toFixed(2)}।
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
                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                : !activeCard
                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                  : parsedAmount > 0
                    ? 'l7-cta-gradient text-white shadow-md active:scale-[0.99]'
                    : 'bg-slate-200 text-slate-500 border border-slate-300'
            }`}
          >
            {remainingTurnover > 0
              ? `Complete turnover first (৳${remainingTurnover.toFixed(2)} left)`
              : !activeCard
                ? 'ব্যাংক কার্ড সেটআপ করুন'
                : 'Withdraw'}
          </button>
        </div>
      </div>

      {/* Withdrawal Request Successful Modal */}
      {successModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center px-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="withdraw-success-title"
          onClick={() => setSuccessModalOpen(false)}
        >
          <div
            className="relative w-full max-w-[330px] rounded-[18px] bg-white px-7 pt-[60px] pb-7 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Floating Coral Checkmark Badge & Confetti */}
            <div className="pointer-events-none absolute -top-[58px] left-1/2 -translate-x-1/2 w-[230px] h-[112px] flex items-center justify-center">
              <svg
                viewBox="0 0 230 112"
                className="w-full h-full overflow-visible"
                aria-hidden="true"
              >
                {/* Left yellow angled bar (top-left) */}
                <rect
                  x="42"
                  y="20"
                  width="24"
                  height="5"
                  rx="2.5"
                  fill="#FCD32F"
                  transform="rotate(28 54 22.5)"
                />
                {/* Left green dot */}
                <circle cx="67" cy="49" r="9.5" fill="#00B87C" />
                {/* Left small red dot */}
                <circle cx="48" cy="67" r="4" fill="#FF6F66" />
                {/* Left lower yellow angled bar */}
                <rect
                  x="57"
                  y="83"
                  width="18"
                  height="4.5"
                  rx="2.25"
                  fill="#FCD32F"
                  transform="rotate(26 66 85.25)"
                />
                {/* Top-right small green dot */}
                <circle cx="150" cy="27" r="5" fill="#00B87C" />
                {/* Right yellow tilted bar */}
                <rect
                  x="159"
                  y="26"
                  width="28"
                  height="6"
                  rx="3"
                  fill="#FCD32F"
                  transform="rotate(-55 173 29)"
                />
                {/* Right coral curved arc */}
                <path
                  d="M167 52 C164 66, 178 73, 185 60"
                  fill="none"
                  stroke="#FF6F66"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                />
                {/* Main coral circle */}
                <circle cx="115" cy="60" r="35" fill="#FF736B" />
                {/* Crisp white checkmark */}
                <path
                  d="M99 61 L110 72 L132 47"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="7.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <h2
              id="withdraw-success-title"
              className="text-[19px] font-bold text-[#142038] leading-snug tracking-tight"
            >
              Withdrawal request successful
            </h2>

            <p className="mt-2.5 text-[13.5px] leading-[1.55] text-[#7A869A]">
              We will complete the withdrawal within 2 hours!
              <br />
              Please wait patiently...
            </p>

            <button
              type="button"
              onClick={() => setSuccessModalOpen(false)}
              className="mt-7 w-full h-[46px] rounded-full bg-gradient-to-b from-[#FFD74A] to-[#F3C633] text-white text-[16px] font-bold shadow-[0_6px_14px_rgba(243,198,51,0.35)] active:scale-[0.98] transition-transform cursor-pointer"
            >
              Confirm
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
