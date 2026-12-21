import React, { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { usePlatform } from '../context/PlatformContext';
import { TransactionType } from '../types/platform';

export const GiftPage: React.FC = () => {
  const { transactions, redeemGiftCode, showToast } = usePlatform();
  const [giftCode, setGiftCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const giftHistory = transactions.filter(
    (t) => t.type === TransactionType.BONUS && t.method.toLowerCase().includes('gift')
  );

  const handleReceive = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = giftCode.trim().toUpperCase();
    if (!trimmed) {
      showToast('Please enter gift code', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await redeemGiftCode(trimmed);
      if (res.ok) {
        setGiftCode('');
      } else {
        showToast(res.error || 'Invalid gift code', 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell showBack headerTitle="Gift">
      <div className="min-h-[calc(100vh-116px)] bg-[#F3F6FB] pb-10 text-[#0B1F5C]">
        {/* Top Gift Banner */}
        <div className="w-full overflow-hidden border-b border-slate-200">
          <img
            src="/assets/icons/gift_hero_banner.png"
            alt="Gift Box"
            draggable={false}
            className="w-full h-auto block"
          />
        </div>

        <div className="px-3.5 pt-3.5 space-y-3.5">
          {/* Redeem Card */}
          <form
            onSubmit={handleReceive}
            className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200 space-y-4"
          >
            <div className="space-y-0.5 text-[14px] text-slate-500 font-medium">
              <div>Hi</div>
              <div>We have a gift for you</div>
            </div>

            <div className="space-y-2.5">
              <label
                htmlFor="gift-code-input"
                className="block text-[14px] font-bold text-[#061852]"
              >
                Please enter the gift code below
              </label>
              <input
                id="gift-code-input"
                type="text"
                value={giftCode}
                onChange={(e) => setGiftCode(e.target.value)}
                placeholder="Please enter gift code"
                className="w-full rounded-full bg-[#F3F6FB] border border-slate-200 px-5 py-3 text-[14px] font-semibold text-[#061852] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#061852] uppercase"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-full l7-cta-gradient text-white text-[15px] font-bold shadow-md active:scale-[0.99] transition-transform cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Applying...' : 'Receive'}
            </button>
          </form>

          {/* History Card */}
          <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200 space-y-4">
            <div className="flex items-center gap-2 text-[15px] font-bold text-[#061852]">
              <span className="w-6 h-6 rounded-md bg-[#E60012] text-white flex items-center justify-center">
                <CalendarDays className="w-4 h-4" />
              </span>
              <span>History</span>
            </div>

            {giftHistory.length === 0 ? (
              <div className="py-6 flex flex-col items-center justify-center text-center">
                <img
                  src="/assets/icons/gift_empty_scroll.png"
                  alt="No data"
                  draggable={false}
                  className="w-44 h-auto opacity-85"
                />
                <div className="text-[13px] text-slate-500 mt-2 font-medium">No data</div>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {giftHistory.map((tx) => (
                  <div key={tx.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-[#061852]">{tx.method}</div>
                      <div className="text-[11px] text-slate-500">{tx.timestamp}</div>
                    </div>
                    <div className="font-extrabold text-[#059669] font-mono-num">
                      +৳{tx.amount.toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
};
