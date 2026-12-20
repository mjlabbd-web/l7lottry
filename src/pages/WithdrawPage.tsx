import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw, Wallet } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ModalSheet } from '../components/ModalSheet';
import { usePlatform } from '../context/PlatformContext';
import { WithdrawMethod } from '../types/platform';

const WITHDRAW_PRESETS = [100, 500, 2000, 5000, 10000, 15000, 20000, 25000];

export const WithdrawPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    user,
    balance,
    boundNagad,
    boundBkash,
    boundUsdt,
    setBoundNagad,
    setBoundBkash,
    setBoundUsdt,
    simulateWithdraw,
    refreshBalance,
    showToast,
  } = usePlatform();

  const requiredTurnover = Number(user?.requiredTurnover ?? 0);
  const completedTurnover = Number(user?.completedTurnover ?? 0);
  const remainingTurnover = Math.max(0, Number(user?.remainingTurnover ?? Math.max(0, requiredTurnover - completedTurnover)));
  const turnoverPct = requiredTurnover > 0 ? Math.min(100, Math.round((completedTurnover / requiredTurnover) * 100)) : 100;

  const [method, setMethod] = useState<'E-Wallet' | 'USDT'>('E-Wallet');
  const [ewalletProvider, setEwalletProvider] = useState<'NAGAD' | 'BKASH'>('NAGAD');
  const [amountInput, setAmountInput] = useState<string>('');
  const [spinning, setSpinning] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editValue, setEditValue] = useState('');

  const parsedAmount = Math.max(0, Number(amountInput) || 0);
  const formattedBalance = balance.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const activeAccountLabel =
    method === 'USDT' ? 'USDT-TRC20' : ewalletProvider;
  const activeAccountValue =
    method === 'USDT'
      ? boundUsdt
      : ewalletProvider === 'NAGAD'
      ? boundNagad
      : boundBkash;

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

  const handleOpenAccountModal = () => {
    setEditValue(activeAccountValue);
    setAccountModalOpen(true);
  };

  const handleSaveAccount = () => {
    const trimmed = editValue.trim();
    if (!trimmed) {
      showToast('Enter a valid account number or address', 'error');
      return;
    }
    if (method === 'USDT') {
      setBoundUsdt(trimmed);
    } else if (ewalletProvider === 'NAGAD') {
      setBoundNagad(trimmed);
    } else {
      setBoundBkash(trimmed);
    }
    setAccountModalOpen(false);
    showToast(`${activeAccountLabel} account updated`, 'success');
  };

  const handleWithdraw = () => {
    const withdrawMethod =
      method === 'USDT' ? WithdrawMethod.USDT : WithdrawMethod.EWALLET;
    const res = simulateWithdraw(
      parsedAmount,
      withdrawMethod,
      `${activeAccountLabel} · ${activeAccountValue}`
    );
    if (!res.ok) {
      showToast(res.error || 'Unable to process simulated withdrawal', 'error');
      return;
    }
    setAmountInput('');
  };

  return (
    <div className="min-h-screen bg-[#060A1F] text-slate-100 pb-10">
      {/* Sticky Top Bar matching screenshot */}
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
        {/* Golden Available Balance Card matching screenshot */}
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

        {/* 2 Method Tiles: E-Wallet & USDT matching screenshot */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMethod('E-Wallet')}
            className={`w-[116px] min-h-[76px] rounded-xl px-3 py-2.5 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer border ${
              method === 'E-Wallet'
                ? 'bg-gradient-to-br from-[#F2C94C] to-[#DB9F1D] border-[#FFE48A]/60 text-white shadow-md'
                : 'bg-[#0C1338] border-[#1D2C73] text-[#C5D0F0] hover:bg-[#131E54]'
            }`}
          >
            <span className="w-8 h-8 rounded-lg bg-[#2563EB] border border-white/25 flex items-center justify-center shadow-sm">
              <Wallet className="w-4.5 h-4.5 text-[#FFD13B]" />
            </span>
            <span className="text-[12.5px] font-semibold leading-none">E-Wallet</span>
          </button>

          <button
            type="button"
            onClick={() => setMethod('USDT')}
            className={`w-[116px] min-h-[76px] rounded-xl px-3 py-2.5 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer border ${
              method === 'USDT'
                ? 'bg-gradient-to-br from-[#F2C94C] to-[#DB9F1D] border-[#FFE48A]/60 text-white shadow-md'
                : 'bg-[#0C1338] border-[#1D2C73] text-[#C5D0F0] hover:bg-[#131E54]'
            }`}
          >
            <img
              src="/assets/icons/pay_usdt.png"
              alt="USDT"
              draggable={false}
              className="w-8 h-8 rounded-full object-cover shadow-sm"
            />
            <span className="text-[12.5px] font-semibold leading-none">USDT</span>
          </button>
        </div>

        {/* Bound Receiving Account Row (NAGAD / BKASH / USDT-TRC20) matching screenshot */}
        <button
          type="button"
          onClick={handleOpenAccountModal}
          className="w-full rounded-2xl bg-[#0C1338] border border-[#1D2C73] px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#131E54] transition-colors cursor-pointer shadow-sm"
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              {method === 'USDT' ? (
                <img
                  src="/assets/icons/pay_usdt.png"
                  alt=""
                  aria-hidden="true"
                  className="w-5 h-5 rounded-full object-cover"
                />
              ) : (
                <span className="w-5 h-5 rounded bg-[#2563EB] flex items-center justify-center">
                  <Wallet className="w-3.5 h-3.5 text-white" />
                </span>
              )}
              <span className="text-[14px] font-bold text-white tracking-wide">
                {activeAccountLabel}
              </span>
            </div>
            <div className="text-[13.5px] font-mono-num text-[#9BA8D6]">
              {activeAccountValue}
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#8B98C7]" />
        </button>

        {/* Withdrawal Amount Card matching screenshot */}
        <div className="rounded-2xl bg-[#0C1338] border border-[#1D2C73] p-4 shadow-md space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-md bg-[#F59E0B]/20 border border-[#F59E0B]/40 flex items-center justify-center">
              <Wallet className="w-3.5 h-3.5 text-[#FFD13B]" />
            </span>
            <h2 className="text-[15px] font-bold text-white">Withdrawal Amount</h2>
          </div>

          {/* 4x2 Presets: 100, 500, 2K, 5K, 10K, 15K, 20K, 25K */}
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
            <span className="text-[18px] font-extrabold text-[#F2C94C]">
              {method === 'USDT' ? '₮' : '৳'}
            </span>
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

            {requiredTurnover > 0 && (
              <div className="rounded-xl bg-[#080D29] border border-[#1D2C73] p-3 space-y-2 mt-1">
                <div className="flex items-center justify-between text-[11.5px] font-semibold">
                  <span className="text-[#B8C5EE]">2× Betting Turnover</span>
                  <span className={remainingTurnover > 0 ? 'text-amber-300 font-mono-num' : 'text-emerald-400 font-mono-num'}>
                    {remainingTurnover > 0 ? `Need ৳${remainingTurnover.toFixed(2)} more` : 'Unlocked'}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#131E54] overflow-hidden">
                  <div
                    className={`h-full transition-all ${remainingTurnover > 0 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                    style={{ width: `${turnoverPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#9BA8D6] font-mono-num">
                  <span>Bet: ৳{completedTurnover.toFixed(2)}</span>
                  <span>Target: ৳{requiredTurnover.toFixed(2)}</span>
                </div>
              </div>
            )}
          </div>

          {/* Full-width Withdraw Pill Button */}
          <button
            type="button"
            onClick={handleWithdraw}
            disabled={remainingTurnover > 0}
            className={`w-full min-h-[46px] rounded-full text-[15px] font-semibold transition-all cursor-pointer disabled:cursor-not-allowed ${
              remainingTurnover > 0
                ? 'bg-[#1D254F] text-amber-300/80 border border-amber-500/30'
                : parsedAmount > 0
                  ? 'l7-cta-gradient text-white shadow-md active:scale-[0.99]'
                  : 'bg-[#1D254F] text-[#8E9BC7] border border-[#2C3B80]'
            }`}
          >
            {remainingTurnover > 0
              ? `Turnover Locked (৳${remainingTurnover.toFixed(2)} left)`
              : 'Withdraw'}
          </button>
        </div>
      </div>

      {/* Edit / Switch Receiving Account Modal */}
      <ModalSheet
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        title="Receiving Account"
      >
        <div className="space-y-3.5 text-xs">
          {method === 'E-Wallet' && (
            <div className="grid grid-cols-2 gap-2">
              {(['NAGAD', 'BKASH'] as const).map((prov) => (
                <button
                  key={prov}
                  type="button"
                  onClick={() => {
                    setEwalletProvider(prov);
                    setEditValue(prov === 'NAGAD' ? boundNagad : boundBkash);
                  }}
                  className={`py-2.5 rounded-xl font-bold border cursor-pointer ${
                    ewalletProvider === prov
                      ? 'l7-cta-gradient text-white border-[#38BDF8]/60'
                      : 'bg-[#080D29] text-slate-300 border-[#1D2C73]'
                  }`}
                >
                  {prov}
                </button>
              ))}
            </div>
          )}

          <div>
            <label className="block text-[#9BA8D6] mb-1.5 font-medium">
              {method === 'USDT'
                ? 'TRC20 Wallet Address'
                : `${ewalletProvider} Account Number`}
            </label>
            <input
              type="text"
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              className="w-full rounded-xl bg-[#080D29] border border-[#1D2C73] px-3.5 py-2.5 text-sm font-mono-num text-white focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={handleSaveAccount}
            className="w-full py-2.5 rounded-full l7-cta-gradient text-white text-sm font-bold cursor-pointer"
          >
            Save Account
          </button>
        </div>
      </ModalSheet>
    </div>
  );
};
