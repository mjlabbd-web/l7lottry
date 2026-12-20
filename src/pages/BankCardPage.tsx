import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, Eye, EyeOff, Lock, ShieldCheck, Wallet } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePlatform } from '../context/PlatformContext';
import { apiRequest } from '../services/apiClient';
import { BankCardEntry, DemoUser } from '../types/platform';

const ALL_PROVIDERS: ('BKASH' | 'NAGAD')[] = ['BKASH', 'NAGAD'];

export const BankCardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, applyServerUserSnapshot, showToast } = usePlatform();

  const bankCards: BankCardEntry[] = useMemo(
    () => (Array.isArray(user?.bankCards) ? user!.bankCards! : []),
    [user]
  );

  const availableProviders = useMemo(
    () => ALL_PROVIDERS.filter((p) => !bankCards.some((c) => c.provider === p)),
    [bankCards]
  );

  const isMaxLocked = bankCards.length >= 2 || availableProviders.length === 0;

  const [selectedProvider, setSelectedProvider] = useState<'BKASH' | 'NAGAD'>(
    availableProviders[0] || 'BKASH'
  );
  const activeProvider = availableProviders.includes(selectedProvider)
    ? selectedProvider
    : availableProviders[0] || 'BKASH';

  const [holderName, setHolderName] = useState('');
  const [walletNumber, setWalletNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isMaxLocked) {
      showToast('সর্বোচ্চ ২টি ব্যাংক কার্ড সেটআপ করা শেষ। আর পরিবর্তন করা যাবে না।', 'error');
      return;
    }
    const cleanName = holderName.trim();
    const cleanNum = walletNumber.replace(/\s+/g, '');
    if (cleanName.length < 2) {
      showToast('সঠিক নাম লিখুন।', 'error');
      return;
    }
    if (!/^01[3-9]\d{8}$/.test(cleanNum)) {
      showToast(`সঠিক ১১ সংখ্যার ${activeProvider} নাম্বার লিখুন (01XXXXXXXXX)।`, 'error');
      return;
    }
    if (!password.trim()) {
      showToast('আপনার অ্যাকাউন্টের পাসওয়ার্ড দিন।', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ user?: DemoUser; bankCards?: BankCardEntry[] }>(
        '/api/wallet/bank-card',
        {
          method: 'POST',
          body: JSON.stringify({
            provider: activeProvider,
            holderName: cleanName,
            walletNumber: cleanNum,
            password,
          }),
        }
      );
      if (!res.ok) {
        showToast(res.error || 'ব্যাংক কার্ড সেটআপ করা যায়নি।', 'error');
        return;
      }
      if (res.user) {
        applyServerUserSnapshot(res.user);
      }
      setHolderName('');
      setWalletNumber('');
      setPassword('');
      showToast(`${activeProvider} ব্যাংক কার্ড সফলভাবে সেটআপ ও লক হয়েছে!`, 'success');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060A1F] text-slate-100 pb-12">
      {/* Top Header matching user's "E-Wallet Payment Method" screenshot */}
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
          <h1 className="text-[17px] font-semibold text-white">E-Wallet Payment Method</h1>
          <span className="w-[38px]" aria-hidden="true" />
        </div>
      </header>

      <div className="max-w-md mx-auto px-4 pt-4 space-y-4">
        {/* Bound Cards List matching screenshot layout */}
        {bankCards.map((card) => (
          <div
            key={card.provider}
            className="rounded-2xl bg-white text-slate-900 shadow-md overflow-hidden border border-slate-200"
          >
            <div className="px-4 py-3 flex items-center justify-between border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center shadow-sm">
                  <Wallet className="w-4.5 h-4.5 text-white" />
                </span>
                <span className="text-[16px] font-extrabold tracking-wide text-slate-900">
                  {card.provider}
                </span>
              </div>
              <span className="w-7 h-7 rounded-full bg-[#F5C518] flex items-center justify-center shadow-sm">
                <Check className="w-4 h-4 text-white stroke-[3.5]" />
              </span>
            </div>
            <div className="px-4 py-3.5 space-y-1.5 text-[14px]">
              <div className="font-semibold text-slate-700">{card.holderName}</div>
              <div className="font-mono-num font-bold text-slate-500 tracking-wider">
                {card.maskedNumber}
              </div>
              <div className="pt-1 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                <Lock className="w-3 h-3" />
                <span>স্থায়ীভাবে লক করা (পরিবর্তনযোগ্য নয়)</span>
              </div>
            </div>
          </div>
        ))}

        {/* Max 2 Cards Locked Banner */}
        {isMaxLocked ? (
          <div className="rounded-2xl bg-[#0C1338] border border-emerald-400/40 p-5 text-center space-y-2.5">
            <div className="mx-auto w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 text-emerald-400" />
            </div>
            <div className="text-sm font-extrabold text-white">
              ব্যাংক কার্ড সেটআপ সম্পূর্ণ হয়েছে (২/২)
            </div>
            <p className="text-xs text-[#9BA8D6] leading-relaxed">
              সর্বোচ্চ ২টি নাম্বার (bKash ও Nagad) সেটআপ করা হয়েছে। নিরাপত্তার কারণে আর কোনো নতুন নাম্বার যুক্ত বা পরিবর্তন করা যাবে না।
            </p>
            <button
              type="button"
              onClick={() => navigate('/withdraw')}
              className="mt-2 w-full py-3 rounded-full l7-cta-gradient text-white text-sm font-extrabold cursor-pointer"
            >
              উত্তোলন পেজে ফিরে যান
            </button>
          </div>
        ) : (
          /* Setup New Bank Card Form */
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl bg-[#0C1338] border border-[#1D2C73] p-4 space-y-4 shadow-md"
          >
            <div className="space-y-1">
              <h2 className="text-[15px] font-extrabold text-white">
                ব্যাংক কার্ড সেটআপ করুন ({bankCards.length}/2)
              </h2>
              <p className="text-[11.5px] text-amber-300/90 leading-snug">
                সর্বোচ্চ ২টি নাম্বার (bKash ও Nagad) সেটআপ করতে পারবেন। একবার সেভ করলে আর কখনো পরিবর্তন করা যাবে না।
              </p>
            </div>

            {/* Method Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#9BA8D6]">পেমেন্ট মেথড নির্বাচন করুন</label>
              <div className="grid grid-cols-2 gap-2.5">
                {availableProviders.map((prov) => {
                  const active = activeProvider === prov;
                  return (
                    <button
                      key={prov}
                      type="button"
                      onClick={() => setSelectedProvider(prov)}
                      className={`py-2.5 px-3 rounded-xl text-xs font-extrabold border flex items-center justify-center gap-2 transition cursor-pointer ${
                        active
                          ? 'l7-cta-gradient text-white border-[#38BDF8]/70 shadow'
                          : 'bg-[#080D29] text-slate-300 border-[#1D2C73]'
                      }`}
                    >
                      <Wallet className="w-4 h-4" />
                      <span>{prov}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Holder Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#9BA8D6]">Name (আপনার নাম)</label>
              <input
                type="text"
                required
                value={holderName}
                onChange={(e) => setHolderName(e.target.value)}
                placeholder="Enter full name"
                className="w-full rounded-xl bg-[#080D29] border border-[#1D2C73] px-3.5 py-2.5 text-sm font-semibold text-white placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
              />
            </div>

            {/* Wallet Number */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#9BA8D6]">
                {activeProvider} Wallet Number
              </label>
              <input
                type="tel"
                required
                value={walletNumber}
                onChange={(e) => setWalletNumber(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full rounded-xl bg-[#080D29] border border-[#1D2C73] px-3.5 py-2.5 text-sm font-mono-num font-bold text-white placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
              />
            </div>

            {/* Account Password Verification */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#9BA8D6]">
                Password (অ্যাকাউন্ট পাসওয়ার্ড)
              </label>
              <div className="flex items-center gap-2 rounded-xl bg-[#080D29] border border-[#1D2C73] px-3.5 py-2.5 focus-within:border-[#38BDF8]">
                <Lock className="w-4 h-4 text-[#38BDF8] shrink-0" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter login password"
                  className="w-full bg-transparent text-sm font-semibold text-white placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-full l7-cta-gradient text-white text-sm font-extrabold shadow-md cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'সেভ হচ্ছে...' : `${activeProvider} ব্যাংক কার্ড সেটআপ করুন`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
