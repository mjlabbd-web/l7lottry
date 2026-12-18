import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Wallet } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { PaymentMethodBadge } from '../components/BrandIllustrations';
import { usePlatform } from '../context/PlatformContext';
import { TransactionType, WithdrawMethod } from '../types/platform';

const PRESET_WITHDRAW = [100, 500, 2000, 5000, 10000, 15000, 20000, 25000];

const WalletRing: React.FC<{ percent: number }> = ({ percent }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const r = 34;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="relative w-22 h-22 mx-auto flex items-center justify-center">
      <svg viewBox="0 0 84 84" className="w-22 h-22 -rotate-90" aria-hidden="true">
        <circle
          cx="42"
          cy="42"
          r={r}
          fill="none"
          stroke="#35408E"
          strokeWidth="7.5"
        />
        {clamped > 0 && (
          <circle
            cx="42"
            cy="42"
            r={r}
            fill="none"
            stroke="#38BDF8"
            strokeWidth="7.5"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
          />
        )}
      </svg>
      <span className="absolute text-[15px] font-bold text-white font-mono-num">{clamped}%</span>
    </div>
  );
};

export const WalletPage: React.FC = () => {
  const navigate = useNavigate();
  const historyRef = useRef<HTMLDivElement | null>(null);
  const {
    balance,
    thirdPartyBalance,
    totalDepositAmount,
    totalWithdrawAmount,
    gameWallets,
    transactions,
    boundBkash,
    transferAllToMain,
    simulateWithdraw,
    showToast,
  } = usePlatform();

  const [quickAmount, setQuickAmount] = useState<string>('0');
  const [historyTab, setHistoryTab] = useState<'deposit' | 'withdraw'>('deposit');

  const depositHistory = transactions.filter((t) => t.type === TransactionType.DEPOSIT);
  const withdrawHistory = transactions.filter((t) => t.type === TransactionType.WITHDRAW);

  const totalCombined = balance + thirdPartyBalance;
  const mainPct = totalCombined > 0 ? Math.round((balance / totalCombined) * 100) : 0;
  const thirdPct = totalCombined > 0 ? Math.round((thirdPartyBalance / totalCombined) * 100) : 0;

  const handleQuickWithdraw = () => {
    const val = Number(quickAmount);
    const res = simulateWithdraw(val, WithdrawMethod.BKASH, boundBkash);
    if (!res.ok) {
      showToast(res.error || 'Unable to withdraw', 'error');
      return;
    }
    setQuickAmount('0');
  };

  const scrollToHistory = (tab: 'deposit' | 'withdraw') => {
    setHistoryTab(tab);
    historyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const formattedBalance = balance.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return (
    <AppShell showBack headerTitle="Wallet">
      <div className="pb-8 bg-[#060A1F]">
        {/* Blue Gradient Wallet Hero */}
        <div className="bg-gradient-to-b from-[#1AA6E8] to-[#1A4FA8] px-4 pt-3 pb-5 text-white text-center space-y-3">
          <div className="flex items-center justify-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center">
              <Wallet className="w-4 h-4 text-white" />
            </span>
            <span className="text-[15px] font-medium">Wallet</span>
          </div>

          <div>
            <div className="text-[28px] font-extrabold font-mono-num leading-tight">
              ৳{formattedBalance}
            </div>
            <div className="text-[12px] text-white/90 mt-0.5">Total balance</div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="border-r border-white/25 pr-2">
              <div className="text-[15px] font-bold font-mono-num">
                {totalWithdrawAmount.toLocaleString()}
              </div>
              <div className="text-[11px] text-white/85">Total Withdrawal Amount</div>
            </div>
            <div className="pl-2">
              <div className="text-[15px] font-bold font-mono-num">
                {totalDepositAmount.toLocaleString()}
              </div>
              <div className="text-[11px] text-white/85">Total deposit amount</div>
            </div>
          </div>
        </div>

        <div className="px-3 pt-3 space-y-3">
          {/* Main Wallet & 3rd Party Wallet Deep Navy Card */}
          <div className="rounded-2xl bg-[#0C1338] p-4 shadow-md border border-[#1D2C73] space-y-4">
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="space-y-1.5">
                <WalletRing percent={mainPct} />
                <div className="text-[14px] font-bold text-white font-mono-num">
                  ৳{balance.toFixed(2)}
                </div>
                <div className="text-[12px] text-[#B8C5EE]">Main wallet</div>
              </div>
              <div className="space-y-1.5">
                <WalletRing percent={thirdPct} />
                <div className="text-[14px] font-bold text-white font-mono-num">
                  ৳{thirdPartyBalance.toFixed(2)}
                </div>
                <div className="text-[12px] text-[#B8C5EE]">3rd party wallet</div>
              </div>
            </div>

            {/* Full-width Red-to-Blue CTA */}
            <button
              type="button"
              onClick={transferAllToMain}
              className="w-full py-2.5 rounded-full l7-cta-gradient text-white text-[14px] font-bold shadow-md active:scale-[0.99] transition-transform cursor-pointer"
            >
              Main wallet transfer
            </button>

            {/* 4 Rounded-Square Quick Action Icons */}
            <div className="grid grid-cols-4 gap-2 text-center pt-1">
              <button
                type="button"
                onClick={() => navigate('/deposit')}
                className="flex flex-col items-center gap-2 active:scale-95 transition-transform cursor-pointer"
              >
                <img
                  src="/assets/icons/wallet_deposit.png"
                  alt="Deposit"
                  draggable={false}
                  className="w-12 h-12 rounded-2xl object-cover ring-1 ring-amber-400/45 shadow-[0_4px_12px_rgba(245,158,11,0.28)]"
                />
                <span className="text-[11px] font-medium text-[#D5DFF8] leading-tight">Deposit</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/withdraw')}
                className="flex flex-col items-center gap-2 active:scale-95 transition-transform cursor-pointer"
              >
                <img
                  src="/assets/icons/wallet_withdraw.png"
                  alt="Withdraw"
                  draggable={false}
                  className="w-12 h-12 rounded-2xl object-cover ring-1 ring-sky-400/45 shadow-[0_4px_12px_rgba(56,189,248,0.28)]"
                />
                <span className="text-[11px] font-medium text-[#D5DFF8] leading-tight">Withdraw</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/deposit-history')}
                className="flex flex-col items-center gap-2 active:scale-95 transition-transform cursor-pointer"
              >
                <img
                  src="/assets/icons/wallet_dep_hist.png"
                  alt="Deposit history"
                  draggable={false}
                  className="w-12 h-12 rounded-2xl object-cover ring-1 ring-rose-400/45 shadow-[0_4px_12px_rgba(244,63,94,0.28)]"
                />
                <span className="text-[11px] font-medium text-[#D5DFF8] leading-tight">
                  Deposit history
                </span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/withdraw-history')}
                className="flex flex-col items-center gap-2 active:scale-95 transition-transform cursor-pointer"
              >
                <img
                  src="/assets/icons/wallet_wdr_hist.png"
                  alt="Withdrawal history"
                  draggable={false}
                  className="w-12 h-12 rounded-2xl object-cover ring-1 ring-emerald-400/45 shadow-[0_4px_12px_rgba(16,185,129,0.28)]"
                />
                <span className="text-[11px] font-medium text-[#D5DFF8] leading-tight">
                  Withdrawal history
                </span>
              </button>
            </div>
          </div>

          {/* 2 Game Wallet Summary Tiles (ARGame + Lottery with 8-ball watermark) */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-[#0C1338] border border-[#1D2C73] py-5 px-3 text-center">
              <div className="text-[14px] font-bold text-white font-mono-num">
                {thirdPartyBalance.toFixed(2)}
              </div>
              <div className="text-[12px] text-[#9BA8D6] mt-1">ARGame</div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/wingo')}
              className="relative overflow-hidden rounded-xl bg-[#0C1338] border border-[#1D2C73] py-5 px-3 text-center cursor-pointer hover:bg-[#131E54] transition-colors"
            >
              <div
                className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-15"
                aria-hidden="true"
              >
                <div className="w-16 h-16 rounded-full border-4 border-[#8B98C7] flex items-center justify-center text-2xl font-black text-[#8B98C7]">
                  8
                </div>
              </div>
              <div className="relative text-[14px] font-bold text-white font-mono-num">
                {gameWallets.reduce((a, b) => a + b.balance, 0).toFixed(2)}
              </div>
              <div className="relative text-[12px] text-[#9BA8D6] mt-1">Lottery</div>
            </button>
          </div>

          {/* bKash Quick Withdraw Card */}
          <div className="rounded-2xl bg-[#0C1338] p-3.5 shadow-sm border border-[#1D2C73] space-y-3">
            <button
              type="button"
              onClick={() => navigate('/withdraw')}
              className="w-full flex items-center justify-between pb-2 border-b border-white/10 cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <PaymentMethodBadge method="bKash" />
                <div className="text-left">
                  <div className="text-xs font-extrabold text-white">BKASH</div>
                  <div className="text-[11px] font-mono-num text-[#9BA8D6]">{boundBkash}</div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#9BA8D6]" />
            </button>

            <div className="text-xs font-bold text-white">Withdrawal Amount</div>
            <div className="grid grid-cols-4 gap-2">
              {PRESET_WITHDRAW.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setQuickAmount(String(amt))}
                  className={`py-1.5 rounded-lg text-xs font-bold font-mono-num border transition-colors cursor-pointer ${
                    Number(quickAmount) === amt
                      ? 'border-[#38BDF8] bg-[#1E3A8A] text-[#60C5FF]'
                      : 'border-[#1D2C73] bg-[#080D29] text-slate-200 hover:bg-[#131E54]'
                  }`}
                >
                  {amt >= 1000 ? `${amt / 1000}K` : amt}
                </button>
              ))}
            </div>

            <div className="rounded-xl bg-[#080D29] border border-[#1D2C73] px-3 py-2 flex items-center gap-2">
              <span className="text-base font-extrabold text-[#38BDF8]">৳</span>
              <input
                type="number"
                min="0"
                value={quickAmount}
                onChange={(e) => setQuickAmount(e.target.value)}
                className="w-full bg-transparent text-base font-bold font-mono-num text-white focus:outline-none"
              />
            </div>

            <div className="text-[11px] text-[#9BA8D6] font-medium">
              Withdrawable balance{' '}
              <span className="font-bold text-[#38BDF8] font-mono-num">৳{balance.toFixed(2)}</span>
            </div>

            <button
              type="button"
              onClick={handleQuickWithdraw}
              className="w-full py-2.5 rounded-full l7-cta-gradient text-white text-sm font-bold transition-opacity hover:opacity-95 cursor-pointer"
            >
              Withdraw
            </button>
          </div>

          {/* Deposit & Withdrawal History */}
          <div
            ref={historyRef}
            className="rounded-2xl bg-[#0C1338] p-3.5 shadow-sm border border-[#1D2C73] space-y-3"
          >
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#080D29]">
              <button
                type="button"
                onClick={() => setHistoryTab('deposit')}
                className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                  historyTab === 'deposit' ? 'coral-gradient text-white' : 'text-slate-300'
                }`}
              >
                Deposit History
              </button>
              <button
                type="button"
                onClick={() => setHistoryTab('withdraw')}
                className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                  historyTab === 'withdraw' ? 'coral-gradient text-white' : 'text-slate-300'
                }`}
              >
                Withdrawal History
              </button>
            </div>

            <div className="divide-y divide-white/10">
              {(historyTab === 'deposit' ? depositHistory : withdrawHistory).map((tx) => (
                <div key={tx.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-white">
                      {tx.method} {tx.channel ? `· ${tx.channel}` : ''}
                    </div>
                    <div className="text-[11px] text-[#9BA8D6]">{tx.timestamp}</div>
                  </div>
                  <div className="text-right">
                    <div
                      className={`font-extrabold font-mono-num ${
                        tx.type === TransactionType.DEPOSIT ? 'text-[#25C16F]' : 'text-[#60C5FF]'
                      }`}
                    >
                      {tx.type === TransactionType.DEPOSIT ? '+' : '-'}৳{tx.amount.toFixed(2)}
                    </div>
                    <div className="text-[10px] text-[#9BA8D6]">{tx.status}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
};
