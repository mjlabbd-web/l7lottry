import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Gift,
  History,
  Home,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { PaymentMethodBadge } from '../components/BrandIllustrations';
import { usePlatform } from '../context/PlatformContext';
import { DEPOSIT_CHANNELS, DepositChannel } from '../services/paymentService';
import { DepositMethod, TransactionType } from '../types/platform';

const PRESET_AMOUNTS: Record<DepositMethod, { label: string; value: number }[]> = {
  [DepositMethod.NAGAD]: [
    { label: '100', value: 100 },
    { label: '300', value: 300 },
    { label: '500', value: 500 },
    { label: '1K', value: 1000 },
    { label: '2K', value: 2000 },
    { label: '5K', value: 5000 },
    { label: '10K', value: 10000 },
    { label: '20K', value: 20000 },
  ],
  [DepositMethod.BKASH]: [
    { label: '300', value: 300 },
    { label: '500', value: 500 },
    { label: '1K', value: 1000 },
    { label: '2K', value: 2000 },
    { label: '5K', value: 5000 },
    { label: '10K', value: 10000 },
    { label: '20K', value: 20000 },
    { label: '30K', value: 30000 },
  ],
  [DepositMethod.USDT]: [
    { label: '10', value: 10 },
    { label: '50', value: 50 },
    { label: '100', value: 100 },
    { label: '300', value: 300 },
    { label: '500', value: 500 },
    { label: '1K', value: 1000 },
  ],
};

export const DepositPage: React.FC = () => {
  const navigate = useNavigate();
  const { balance, transactions, simulateDeposit, refreshBalance, showToast, siteSettings } = usePlatform();
  const historyRef = useRef<HTMLDivElement | null>(null);

  const [method, setMethod] = useState<DepositMethod>(DepositMethod.NAGAD);
  const allChannels = useMemo<DepositChannel[]>(() => {
    const customList = Array.isArray(siteSettings?.depositNumbers)
      ? siteSettings.depositNumbers
      : null;

    const formatRange = (min: number, max: number) => {
      const fmtMax = max >= 1000 && max % 1000 === 0 ? `${max / 1000}K` : String(max);
      return `Balance:${min} - ${fmtMax}`;
    };

    const buildMethodChannels = (target: DepositMethod.NAGAD | DepositMethod.BKASH): DepositChannel[] => {
      if (customList && customList.length > 0) {
        const activeItems = customList
          .filter((item) => item.method === target && item.active !== false && item.walletNo)
          .map((item) => ({
            id: item.id,
            name: item.label,
            range: formatRange(item.min, item.max),
            min: item.min,
            max: item.max,
            walletNo: item.walletNo,
            method: target,
          }));
        if (activeItems.length > 0) return activeItems;
      }
      return DEPOSIT_CHANNELS.filter((c) => c.method === target);
    };

    return [
      ...buildMethodChannels(DepositMethod.NAGAD),
      ...buildMethodChannels(DepositMethod.BKASH),
      ...DEPOSIT_CHANNELS.filter((c) => c.method === DepositMethod.USDT),
    ];
  }, [siteSettings?.depositNumbers]);

  const channels = useMemo(
    () => allChannels.filter((c) => c.method === method),
    [allChannels, method]
  );
  const [selectedChannelId, setSelectedChannelId] = useState<string>(DEPOSIT_CHANNELS[0].id);
  const [amountInput, setAmountInput] = useState<string>('500');

  // Step 2: Active Payment Gateway Checkout View
  const [gatewayOpen, setGatewayOpen] = useState(false);
  const [gatewayLang, setGatewayLang] = useState<'bn' | 'en'>('bn');
  const [trxId, setTrxId] = useState('');
  const [howToTrxOpen, setHowToTrxOpen] = useState(false);
  const [expiryTime, setExpiryTime] = useState<string>('');
  const [remainingSeconds, setRemainingSeconds] = useState<number>(596);
  const [depositSuccessOpen, setDepositSuccessOpen] = useState(false);

  const activeChannel =
    channels.find((c) => c.id === selectedChannelId) ||
    channels[0] ||
    DEPOSIT_CHANNELS.find((c) => c.method === method) ||
    DEPOSIT_CHANNELS[0];

  const numericAmount = Number(amountInput) || 0;

  useEffect(() => {
    if (!gatewayOpen) return;
    const exp = new Date(Date.now() + 10 * 60 * 1000);
    setExpiryTime(
      exp.toLocaleString('en-US', {
        month: '2-digit',
        day: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      })
    );
    setRemainingSeconds(596);
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [gatewayOpen]);

  const handleMethodSelect = (next: DepositMethod) => {
    setMethod(next);
    const first = allChannels.find((c) => c.method === next);
    if (first) setSelectedChannelId(first.id);
    if (next === DepositMethod.NAGAD) setAmountInput('500');
    else if (next === DepositMethod.BKASH) setAmountInput('1000');
    else setAmountInput('100');
  };

  const handleOpenGateway = () => {
    if (!numericAmount || numericAmount < activeChannel.min || numericAmount > activeChannel.max) {
      showToast(
        `Amount must be between ${activeChannel.min} and ${activeChannel.max} for ${activeChannel.name}.`,
        'error'
      );
      return;
    }
    setTrxId('');
    setHowToTrxOpen(false);
    setGatewayOpen(true);
  };

  const handleCopyWallet = (wallet: string) => {
    navigator.clipboard?.writeText(wallet).catch(() => {});
    showToast(`Copied: ${wallet}`, 'success');
  };

  const handleConfirmGateway = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = trxId.trim();
    if (cleaned.length < 8) {
      showToast(
        gatewayLang === 'bn'
          ? 'সঠিক TrxID লিখুন (কমপক্ষে ৮টি সংখ্যা/অক্ষর)।'
          : 'Enter a valid TrxID (at least 8 characters).',
        'error'
      );
      return;
    }
    const bonusMultiplier = activeChannel.bonusPct ? 1 + activeChannel.bonusPct / 100 : 1;
    const creditedAmount = Number((numericAmount * bonusMultiplier).toFixed(2));
    simulateDeposit(creditedAmount, method, `${activeChannel.name} · TrxID:${cleaned}`);
    setGatewayOpen(false);
    setTrxId('');
    setDepositSuccessOpen(true);
  };

  const depositHistory = transactions.filter((t) => t.type === TransactionType.DEPOSIT);

  // Full Payment Gateway Checkout Screen matching user's Nagad / bKash / USDT screenshots
  if (gatewayOpen) {
    // 1. NAGAD GATEWAY CHECKOUT (IMG-20261216-WA0012_fce60792.jpg)
    if (method === DepositMethod.NAGAD) {
      const isBn = gatewayLang === 'bn';
      const validTrx = trxId.trim().length >= 8;
      const mins = String(Math.floor(remainingSeconds / 60)).padStart(2, '0');
      const secs = String(remainingSeconds % 60).padStart(2, '0');

      return (
        <div className="min-h-screen bg-[#F5F7FA] text-slate-900 flex flex-col">
          {/* Orange Rounded Header matching Nagad Checkout Screenshot */}
          <div className="bg-gradient-to-b from-[#FA842F] via-[#F46D1D] to-[#EC5B13] text-white px-4 pt-3 pb-6 rounded-b-[20px] shadow-sm">
            <div className="max-w-md mx-auto">
              <div className="flex items-center justify-between mb-3">
                <button
                  type="button"
                  onClick={() => setGatewayOpen(false)}
                  className="inline-flex items-center gap-1 text-xs font-semibold bg-white/15 hover:bg-white/25 px-2.5 py-1 rounded-full cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{isBn ? 'ফিরে যান' : 'Back'}</span>
                </button>

                <div className="inline-flex rounded-full bg-white/25 p-0.5 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setGatewayLang('bn')}
                    className={`px-3 py-1 rounded-full cursor-pointer transition-colors ${
                      isBn ? 'bg-white text-[#EC5B13]' : 'text-white'
                    }`}
                  >
                    বাং
                  </button>
                  <button
                    type="button"
                    onClick={() => setGatewayLang('en')}
                    className={`px-3 py-1 rounded-full cursor-pointer transition-colors ${
                      !isBn ? 'bg-white text-[#EC5B13]' : 'text-white'
                    }`}
                  >
                    EN
                  </button>
                </div>
              </div>

              <div className="text-center space-y-1.5">
                <div className="text-[13px] text-white/95 font-medium">
                  {isBn ? 'পেমেন্টের পরিমাণ' : 'Payment Amount'}
                </div>

                <div className="flex items-center justify-center gap-2.5">
                  <span className="text-[32px] font-extrabold font-mono-num tracking-tight leading-none">
                    BDT {numericAmount.toFixed(2)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyWallet(numericAmount.toFixed(2))}
                    aria-label="Copy payment amount"
                    className="w-8 h-8 rounded-lg bg-white/25 hover:bg-white/35 flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                  >
                    <Copy className="w-4 h-4 text-white" />
                  </button>
                </div>

                <div className="inline-flex items-center justify-center gap-1.5 text-[13px] text-white/95 font-medium pt-0.5 font-mono-num">
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {isBn ? `বাকি সময় 00:${mins}:${secs}` : `Remaining time 00:${mins}:${secs}`}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleConfirmGateway}
            className="flex-1 max-w-md w-full mx-auto px-3.5 py-4 space-y-4"
          >
            {/* Recipient Nagad Personal Box */}
            <div className="rounded-xl bg-[#FFF6F2] border border-[#FFE1D4] px-3.5 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/assets/icons/nagad_inline_logo.png"
                  alt="Nagad"
                  draggable={false}
                  className="w-10 h-10 object-contain rounded-lg shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[12px] font-medium text-[#D95C22]">
                    {isBn ? 'প্রাপক · Nagad পার্সোনাল' : 'Recipient · Nagad Personal'}
                  </div>
                  <div className="text-[20px] font-extrabold font-mono-num text-slate-900 tracking-wide leading-tight">
                    {activeChannel.walletNo}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleCopyWallet(activeChannel.walletNo)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-[#F59E6C] px-3.5 py-1.5 text-[13px] font-bold text-[#E25A14] hover:bg-orange-50 active:scale-95 transition-transform shrink-0 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{isBn ? 'কপি' : 'Copy'}</span>
              </button>
            </div>

            {/* Select Payment Method in Nagad (3 cropped tiles) */}
            <div className="space-y-2.5">
              <div className="text-[14px] font-bold text-slate-800">
                {isBn ? 'Nagad-এ পেমেন্ট মেথড নির্বাচন করুন' : 'Select payment method in Nagad'}
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="flex flex-col items-center gap-1.5">
                  <img
                    src="/assets/icons/nagad_send_money.png"
                    alt="Send Money"
                    draggable={false}
                    className="w-16 h-16 rounded-2xl object-cover shadow-sm"
                  />
                  <span className="text-[13px] font-bold text-slate-900">
                    {isBn ? 'সেন্ড মানি' : 'Send Money'}
                  </span>
                </div>

                <div className="flex flex-col items-center gap-1.5 opacity-80">
                  <img
                    src="/assets/icons/nagad_cash_out.png"
                    alt="Cash Out"
                    draggable={false}
                    className="w-16 h-16 rounded-2xl object-cover"
                  />
                  <span className="text-[13px] font-medium text-slate-400">
                    {isBn ? 'ক্যাশ আউট' : 'Cash Out'}
                  </span>
                </div>

                <div className="flex flex-col items-center gap-1.5 opacity-80">
                  <img
                    src="/assets/icons/nagad_add_money.png"
                    alt="Add Money"
                    draggable={false}
                    className="w-16 h-16 rounded-2xl object-cover"
                  />
                  <span className="text-[13px] font-medium text-slate-400">
                    {isBn ? 'অ্যাড মানি' : 'Add Money'}
                  </span>
                </div>
              </div>
            </div>

            {/* Soft Peach Info Alert */}
            <div className="rounded-xl bg-[#FFF1EA] border border-[#FFE0D0] px-3.5 py-2.5 flex items-center gap-2.5 text-[13px] text-[#C84B14]">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#EC5B13]" />
              <span>
                {isBn ? (
                  <>
                    অনুগ্রহ করে <strong className="font-extrabold">সেন্ড মানি</strong> ব্যবহার করে টাকা পাঠান।
                  </>
                ) : (
                  <>
                    Please send money using <strong className="font-extrabold">Send Money</strong>.
                  </>
                )}
              </span>
            </div>

            {/* Transaction ID Card */}
            <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-2xs space-y-3">
              <label className="block text-[14px] font-bold text-slate-800">
                {isBn ? 'লেনদেন আইডি' : 'Transaction ID'}
              </label>

              <input
                type="text"
                value={trxId}
                onChange={(e) => setTrxId(e.target.value)}
                placeholder={
                  isBn ? 'লেনদেন আইডি (যেমন 73V36DXK)' : 'Transaction ID (e.g. 73V36DXK)'
                }
                className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-3 text-[15px] font-semibold font-mono-num text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#EC5B13]"
              />

              <button
                type="submit"
                className={`w-full py-3.5 rounded-xl text-[15px] font-extrabold text-white shadow-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  validTrx
                    ? 'bg-gradient-to-r from-[#FA7D2B] to-[#EC5B13] hover:opacity-95 active:scale-[0.99]'
                    : 'bg-gradient-to-r from-[#FA7D2B] to-[#EC5B13] opacity-90'
                }`}
              >
                <Check className="w-4 h-4 stroke-[3]" />
                <span>{isBn ? 'জমা দিন' : 'Submit'}</span>
              </button>
            </div>

            {/* 100% Secure Payment */}
            <div className="flex items-center justify-center gap-1.5 text-[13px] font-bold text-[#EC5B13]">
              <ShieldCheck className="w-4 h-4 fill-[#EC5B13] text-white" />
              <span>{isBn ? '১০০% নিরাপদ পেমেন্ট' : '100% Secure Payment'}</span>
            </div>

            {/* Bottom Important Notice */}
            <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] p-4 space-y-1.5 text-[13px] text-[#78350F]">
              <div className="flex items-center gap-1.5 font-extrabold text-[#92400E]">
                <AlertTriangle className="w-4 h-4 text-[#D97706]" />
                <span>{isBn ? 'গুরুত্বপূর্ণ' : 'Important'}</span>
              </div>
              <p className="leading-relaxed">
                {isBn ? (
                  <>
                    <strong className="font-bold">ভুল লেনদেন আইডি দেবেন না।</strong> Nagad-এ টাকা পাঠানো
                    সম্পন্ন হলে একটি লেনদেন নম্বর তৈরি হয়। এটি হুবহু কপি করে দিন —
                  </>
                ) : (
                  <>
                    <strong className="font-bold">Do not enter an invalid Transaction ID.</strong> Once
                    payment is completed in Nagad, a transaction number is generated. Copy and enter
                    it exactly —
                  </>
                )}
              </p>
            </div>
          </form>
        </div>
      );
    }

    // 2. BKASH GATEWAY CHECKOUT (Screenshot_20261216-175958_e5dc9b24.jpg)
    if (method === DepositMethod.BKASH) {
      const isBn = gatewayLang === 'bn';
      const validTrx = trxId.trim().length >= 8;
      return (
        <div className="min-h-screen bg-white text-slate-900 flex flex-col">
          {/* Dark Green Top Header */}
          <div className="bg-[#0B6A41] text-white px-4 pt-3 pb-4 shadow-sm">
            <div className="max-w-md mx-auto flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <button
                    type="button"
                    onClick={() => setGatewayOpen(false)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold bg-white/15 hover:bg-white/25 px-2 py-0.5 rounded-full cursor-pointer"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    <span>{isBn ? 'ফিরে যান' : 'Back'}</span>
                  </button>
                  <span className="text-[11px] text-white/80 font-mono-num">
                    {activeChannel.name}
                  </span>
                </div>
                <div className="text-xl font-extrabold font-mono-num">
                  BDT {numericAmount.toFixed(2)}
                </div>
                <p className="text-xs text-white/95 mt-0.5 font-medium">
                  {isBn ? 'কম বা বেশি সেন্ড মানি করবেন না' : 'Do not send more or less money'}
                </p>
              </div>

              <div className="text-right space-y-2">
                <div className="flex items-center justify-end gap-1.5 text-xs font-extrabold tracking-wide">
                  <span className="bg-white text-[#0B6A41] px-1.5 py-0.5 rounded font-black">
                    PAY
                  </span>
                  <span>SERVICE</span>
                </div>
                <div className="inline-flex rounded bg-white/15 overflow-hidden text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setGatewayLang('en')}
                    className={`px-2.5 py-1 cursor-pointer ${
                      !isBn ? 'bg-white text-[#0B6A41]' : 'text-white/90'
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setGatewayLang('bn')}
                    className={`px-2.5 py-1 cursor-pointer ${
                      isBn ? 'bg-slate-400/70 text-white' : 'text-white/90'
                    }`}
                  >
                    ভাষা
                  </button>
                </div>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleConfirmGateway}
            className="flex-1 max-w-md w-full mx-auto px-4 py-4 space-y-4"
          >
            {/* Red Warning Text */}
            <p className="text-[14px] font-bold text-[#D93025] leading-snug">
              {isBn
                ? `আপনি যদি টাকার পরিমাণ পরিবর্তন করেন (BDT ${numericAmount.toFixed(2)} ), আপনি ক্রেডিট পেতে সক্ষম হবেন না।`
                : `If you change the amount (BDT ${numericAmount.toFixed(2)}), you will not receive credit.`}
            </p>

            {/* Wallet Number Box */}
            <div className="space-y-1.5">
              <div className="text-[14px] font-extrabold text-slate-900">
                {isBn ? 'ওয়ালেট নং' : 'Wallet No'} <span className="text-purple-700">*</span>
              </div>
              <p className="text-[12.5px] text-slate-700">
                {isBn
                  ? 'এই BKASH নাম্বারে শুধুমাত্র সেন্ড মানি গ্রহণ করা হয়'
                  : 'Only Send Money is accepted on this BKASH number'}
              </p>
              <div className="rounded-lg bg-[#EFF2F6] px-4 py-3 flex items-center justify-between">
                <span className="w-6" aria-hidden="true" />
                <span className="text-[20px] font-extrabold font-mono-num text-slate-900 tracking-wide">
                  {activeChannel.walletNo}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyWallet(activeChannel.walletNo)}
                  aria-label="Copy bKash Wallet Number"
                  className="p-1.5 rounded hover:bg-emerald-100 text-[#0B6A41] active:scale-95 transition-transform cursor-pointer"
                >
                  <Copy className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Send Money Allowed vs Cash Out Not Allowed */}
            <div className="grid grid-cols-2 gap-4 text-center py-1">
              <div className="flex flex-col items-center gap-1.5">
                <div className="w-16 h-16 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-[#E2136E] font-black text-2xl">
                  ৳
                </div>
                <span className="text-[14px] font-extrabold text-[#D93025]">
                  {isBn ? 'সেন্ড মানি' : 'Send Money'}
                </span>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <div className="relative w-16 h-16 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700">
                  <X className="w-12 h-12 text-[#D93025] stroke-[2.5]" />
                </div>
                <span className="text-[14px] font-extrabold text-[#0B6A41]">
                  {isBn ? 'ক্যাশ আউট' : 'Cash Out'}
                </span>
              </div>
            </div>

            {/* Pink BKASH Deposit Provider Card */}
            <div className="space-y-1.5">
              <div className="text-[14px] font-extrabold text-slate-900">
                {isBn ? 'ওয়ালেট প্রদানকারী' : 'Wallet Provider'}
              </div>
              <div className="rounded-xl bg-[#E2136E] px-4 py-2.5 flex items-center gap-4 shadow-sm">
                <img
                  src="/assets/icons/pay_bkash_badge.png"
                  alt="bKash"
                  draggable={false}
                  className="w-14 h-14 rounded-full bg-white object-contain p-0.5 shrink-0"
                />
                <span className="text-white text-lg font-extrabold tracking-wide">
                  BKASH Deposit
                </span>
              </div>
            </div>

            {/* TrxID Input */}
            <div className="space-y-2">
              <div className="text-[14px] font-extrabold text-slate-900">
                {isBn ? 'সেন্ড মানি TrxID নাম্বারটি লিখুন' : 'Enter Send Money TrxID Number'}{' '}
                <span className="text-red-600">* ({isBn ? 'প্রয়োজন' : 'Required'})</span>
              </div>

              <button
                type="button"
                onClick={() => setHowToTrxOpen((v) => !v)}
                className="w-full text-center text-[13px] font-bold text-[#0F9D8A] hover:underline cursor-pointer"
              >
                {isBn
                  ? 'কিভাবে TrxID পেতে হয় তা দেখতে ক্লিক করুন'
                  : 'Click to see how to get TrxID'}
              </button>

              {howToTrxOpen && (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-slate-700 leading-relaxed">
                  {isBn
                    ? 'বিকাশ অ্যাপ থেকে "Send Money" সম্পন্ন করার পর কনফার্মেশন স্ক্রিন বা মেসেজে ৮-১০ অক্ষরের TrxID (যেমন: 9K7A4B2C1D) পাবেন। সেটি নিচের ঘরে লিখুন।'
                    : 'After completing Send Money in your bKash app, copy the 8-10 character TrxID (e.g., 9K7A4B2C1D) from the confirmation SMS/receipt and paste it below.'}
                </div>
              )}

              <input
                type="text"
                value={trxId}
                onChange={(e) => setTrxId(e.target.value)}
                placeholder={
                  isBn ? 'TrxID অবশ্যই পূরণ করতে হবে!' : 'TrxID must be filled!'
                }
                className={`w-full rounded-xl bg-white border-2 px-4 py-3 text-center text-[15px] font-semibold font-mono-num text-slate-900 placeholder:text-slate-400 focus:outline-none ${
                  validTrx ? 'border-[#0B6A41]' : 'border-[#C93B2B]'
                }`}
              />
            </div>

            {/* Expiry Line */}
            <div className="flex items-center gap-3 text-[13px] font-bold">
              <span className="text-slate-800">{isBn ? 'মেয়াদ শেষঃ' : 'Expires:'}</span>
              <span className="text-[#C93B2B] font-mono-num">{expiryTime}</span>
            </div>

            {/* Confirm Button */}
            <div className="flex justify-center pt-1">
              <button
                type="submit"
                className={`px-10 py-2.5 rounded-lg border text-[16px] font-bold transition-all cursor-pointer ${
                  validTrx
                    ? 'bg-[#0B6A41] border-[#0B6A41] text-white shadow-sm'
                    : 'bg-white border-slate-500 text-slate-800 hover:bg-slate-50'
                }`}
              >
                {isBn ? 'নিশ্চিত' : 'Confirm'}
              </button>
            </div>

            {/* Bottom Warning */}
            <div className="text-[13px] font-extrabold text-[#C93B2B] leading-snug pt-1">
              <div className="text-slate-900">{isBn ? 'সতর্কতাঃ' : 'Warning:'}</div>
              {isBn
                ? 'লেনদেন আইডি সঠিকভাবে পূরণ করতে হবে, অন্যথায় স্কোর ব্যর্থ হবে!'
                : 'Transaction ID must be filled accurately, otherwise credit will fail!'}
            </div>
          </form>
        </div>
      );
    }

    // 3. USDT TRC20 GATEWAY CHECKOUT (TRONPAY-USDT / 66wallet-USDT)
    return (
      <div className="min-h-screen bg-[#F3F6FB] text-[#0B1F5C] flex flex-col">
        <div className="coral-gradient border-b-2 border-[#E60012] px-4 pt-3 pb-5 text-white shadow-sm">
          <div className="max-w-md mx-auto">
            <div className="flex items-center justify-between mb-3">
              <button
                type="button"
                onClick={() => setGatewayOpen(false)}
                className="inline-flex items-center gap-1 text-xs font-semibold bg-white/15 hover:bg-white/25 px-3 py-1 rounded-full cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <span className="rounded-full bg-[#059669] px-2.5 py-0.5 text-[11px] font-bold">
                TRC20 · +2% Bonus
              </span>
            </div>
            <div className="text-xs text-white/85">{activeChannel.name}</div>
            <div className="text-3xl font-extrabold font-mono-num mt-0.5">
              USDT {numericAmount.toFixed(2)}
            </div>
          </div>
        </div>

        <form
          onSubmit={handleConfirmGateway}
          className="flex-1 max-w-md w-full mx-auto px-4 py-5 space-y-4"
        >
          <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-4 space-y-3">
            <div className="flex items-center gap-3">
              <img
                src="/assets/icons/pay_usdt.png"
                alt="USDT"
                draggable={false}
                className="w-11 h-11 rounded-full object-cover"
              />
              <div>
                <div className="text-sm font-bold text-[#061852]">TRC20 Deposit Address</div>
                <div className="text-[11px] text-[#059669] font-semibold">Bonus: +2% credited automatically</div>
              </div>
            </div>

            <div className="rounded-xl bg-[#F3F6FB] border border-slate-200 px-3 py-2.5 flex items-center justify-between gap-2">
              <span className="text-xs font-mono-num text-[#061852] break-all">
                {activeChannel.walletNo}
              </span>
              <button
                type="button"
                onClick={() => handleCopyWallet(activeChannel.walletNo)}
                className="p-2 rounded-lg bg-[#061852] text-white shrink-0 cursor-pointer hover:bg-[#0B2A8F]"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-4 space-y-2.5">
            <label className="block text-xs font-bold text-[#061852]">
              Enter TRC20 TxID / Transaction Hash <span className="text-[#E60012]">*</span>
            </label>
            <input
              type="text"
              value={trxId}
              onChange={(e) => setTrxId(e.target.value)}
              placeholder="Paste TxID (8+ characters)"
              className="w-full rounded-xl bg-[#F3F6FB] border border-slate-200 px-3.5 py-3 text-sm font-mono-num text-[#061852] placeholder:text-slate-400 focus:outline-none focus:border-[#061852]"
            />
            <button
              type="submit"
              className="w-full py-3 rounded-full l7-cta-gradient text-white text-sm font-extrabold cursor-pointer"
            >
              Confirm USDT Deposit
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <AppShell
      showBack
      headerTitle="Deposit"
      headerRight={
        <button
          type="button"
          onClick={() => navigate('/deposit-history')}
          className="min-h-[40px] px-1 text-[13px] font-medium text-white/90 hover:text-white cursor-pointer whitespace-nowrap"
        >
          Deposit history
        </button>
      }
    >
      <div className="px-3 pt-3 pb-24 space-y-3 bg-[#F3F6FB]">
        {/* Top Balance Card */}
        <div className="coral-gradient rounded-2xl p-4 text-white shadow-md relative overflow-hidden">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-white/85">Balance</div>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-3xl font-extrabold font-mono-num">
                  ৳{balance.toFixed(2)}
                </span>
                <button
                  type="button"
                  onClick={refreshBalance}
                  aria-label="Refresh balance"
                  className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/deposit-history')}
              className="text-xs font-semibold text-white/95 bg-white/15 hover:bg-white/25 px-3 py-1.5 rounded-full cursor-pointer"
            >
              Deposit history
            </button>
          </div>
        </div>

        {/* Payment Method Selector: Nagad / bKash / USDT +2% */}
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { id: DepositMethod.NAGAD, label: 'Nagad' },
            { id: DepositMethod.BKASH, label: 'bKash' },
            { id: DepositMethod.USDT, label: 'USDT', badge: '+2%' },
          ].map((item) => {
            const active = method === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleMethodSelect(item.id)}
                className={`relative rounded-2xl py-3.5 px-2 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? 'coral-gradient text-white shadow-md border border-[#E60012]'
                    : 'bg-white text-[#061852] border border-slate-200 shadow-sm'
                }`}
              >
                {item.badge && (
                  <span className="absolute -top-1 right-1.5 rounded-b-lg rounded-t-sm bg-gradient-to-b from-[#FF1A2D] to-[#C80010] px-1.5 py-0.5 text-[10px] font-extrabold text-white shadow flex flex-col items-center leading-tight">
                    <Gift className="w-3 h-3 mb-0.5 text-[#FDE047]" />
                    <span>{item.badge}</span>
                  </span>
                )}
                <PaymentMethodBadge method={item.id} />
                <span className="text-xs font-bold">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Select Channel — matching exact 2-col grid for Nagad/bKash & stacked cards for USDT */}
        <div className="rounded-2xl bg-white p-3.5 shadow-sm border border-slate-200 space-y-3">
          <div className="text-sm font-extrabold text-[#061852]">Select channel</div>

          {method === DepositMethod.USDT ? (
            <div className="space-y-2.5">
              {channels.map((ch) => {
                const active = activeChannel.id === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setSelectedChannelId(ch.id)}
                    className={`w-full rounded-xl p-3 flex items-center gap-3 text-left transition-all cursor-pointer ${
                      active
                        ? 'coral-gradient text-white shadow-sm'
                        : 'bg-[#F3F6FB] text-[#061852] border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <PaymentMethodBadge method={DepositMethod.USDT} />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-extrabold">{ch.name}</div>
                      <div className={`text-[12px] ${active ? 'text-white/95' : 'text-slate-500'}`}>
                        {ch.range}
                      </div>
                      {ch.bonus && (
                        <div className={`text-[12px] font-semibold ${active ? 'text-amber-200' : 'text-[#E60012]'}`}>
                          {ch.bonus}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {channels.map((ch) => {
                const active = activeChannel.id === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setSelectedChannelId(ch.id)}
                    className={`rounded-xl px-3 py-2.5 text-left transition-all cursor-pointer ${
                      active
                        ? 'coral-gradient text-white shadow-sm'
                        : 'bg-[#F3F6FB] text-[#061852] border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="text-[13px] font-bold leading-snug truncate">{ch.name}</div>
                    <div
                      className={`text-[11.5px] font-mono-num mt-0.5 ${
                        active ? 'text-white/90' : 'text-slate-500'
                      }`}
                    >
                      {ch.range}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Select Amount */}
        <div className="rounded-2xl bg-white p-3.5 shadow-sm border border-slate-200 space-y-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#061852]">
            {method === DepositMethod.USDT && (
              <img
                src="/assets/icons/pay_usdt.png"
                alt=""
                aria-hidden="true"
                className="w-5 h-5 rounded-full"
              />
            )}
            <span>
              {method === DepositMethod.USDT
                ? 'Select amount of USDT'
                : 'Deposit amount'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {PRESET_AMOUNTS[method].map((item) => {
              const active = numericAmount === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setAmountInput(String(item.value))}
                  className={`py-2 rounded-lg text-xs font-extrabold font-mono-num border flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'l7-cta-gradient text-white border-[#E60012] shadow-sm'
                      : 'border-slate-200 bg-[#F3F6FB] text-[#061852] hover:border-[#061852]/40'
                  }`}
                >
                  {method === DepositMethod.USDT ? (
                    <img
                      src="/assets/icons/pay_usdt.png"
                      alt=""
                      aria-hidden="true"
                      className="w-4 h-4 rounded-full"
                    />
                  ) : (
                    <span className={active ? 'text-white' : 'text-[#E60012]'}>৳</span>
                  )}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl bg-[#F3F6FB] border border-slate-200 px-3 py-2.5 flex items-center gap-2 focus-within:border-[#061852]">
            <span className="text-base font-extrabold text-[#E60012]">
              {method === DepositMethod.USDT ? '₮' : '৳'}
            </span>
            <input
              type="number"
              min="1"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder={`Enter ${activeChannel.min} - ${activeChannel.max}`}
              className="w-full bg-transparent text-sm font-bold font-mono-num text-[#061852] placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={handleOpenGateway}
            className="w-full py-3 rounded-full l7-cta-gradient text-white text-sm font-extrabold shadow-md active:scale-[0.99] transition-transform cursor-pointer"
          >
            Deposit via {activeChannel.name}
          </button>
        </div>

        {/* Deposit History */}
        <div
          ref={historyRef}
          className="rounded-2xl bg-white p-3.5 shadow-sm border border-slate-200 space-y-2.5"
        >
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#061852]">
            <History className="w-4 h-4 text-[#E60012]" />
            <span>Deposit history</span>
          </div>
          <div className="divide-y divide-slate-200">
            {depositHistory.map((tx) => (
              <div key={tx.id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-[#061852]">
                    {tx.method} · {tx.channel}
                  </div>
                  <div className="text-[11px] text-slate-500">{tx.timestamp}</div>
                </div>
                <div className="text-right">
                  <div className="font-extrabold text-[#059669] font-mono-num">
                    +৳{tx.amount.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-slate-500 flex items-center justify-end gap-1">
                    <Check className="w-3 h-3 text-[#059669]" />
                    <span>{tx.status}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Sticky Method & Channel Bar */}
      <div className="fixed bottom-[66px] lg:bottom-0 left-0 lg:left-64 right-0 z-20 bg-white/95 backdrop-blur border-t border-slate-200 shadow-[0_-4px_16px_rgba(6,24,82,0.06)] px-4 py-2.5">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] text-slate-500">
              Recharge Method · <span className="font-semibold text-[#061852]">{method}</span>
            </div>
            <div className="text-[12px] font-bold text-[#061852] truncate">
              Channel · {activeChannel.name}
            </div>
          </div>
          <button
            type="button"
            onClick={handleOpenGateway}
            className="px-7 py-2 rounded-full l7-cta-gradient text-white text-xs font-extrabold shadow-sm shrink-0 cursor-pointer active:scale-95 transition-transform"
          >
            Deposit
          </button>
        </div>
      </div>

      {/* Deposit Submitted Confirmation Notification Modal */}
      {depositSuccessOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#061852]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white border border-slate-200 p-6 text-center shadow-2xl space-y-5">
            <div className="mx-auto w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
              <Check className="w-8 h-8 text-[#059669] stroke-[3]" />
            </div>

            <p className="text-[15px] font-bold text-[#061852] leading-relaxed">
              আপনার ডিপোজিট এর আবেদন জমা হয়েছে আপনার সকল তথ্য সঠিক থাকলে এক থেকে পাঁচ মিনিটের মধ্যে আপনার একাউন্টে আপনার অর্থ জমা হবে
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setDepositSuccessOpen(false);
                  navigate('/deposit-history');
                }}
                className="inline-flex items-center justify-center gap-1.5 py-3 px-3 rounded-xl bg-[#061852] hover:bg-[#0B2A8F] text-white text-xs font-extrabold cursor-pointer active:scale-95 transition-transform"
              >
                <History className="w-4 h-4 text-white shrink-0" />
                <span>হিস্টরি দেখুন</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDepositSuccessOpen(false);
                  navigate('/');
                }}
                className="inline-flex items-center justify-center gap-1.5 py-3 px-3 rounded-xl l7-cta-gradient text-white text-xs font-extrabold cursor-pointer active:scale-95 transition-transform"
              >
                <Home className="w-4 h-4 shrink-0" />
                <span>হোম ফিরে যান</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
