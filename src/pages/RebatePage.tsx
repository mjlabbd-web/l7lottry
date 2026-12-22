import React, { useCallback, useEffect, useState } from 'react';
import { Check, ChevronLeft, Film, Gamepad2, LayoutGrid } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePlatform } from '../context/PlatformContext';
import { apiRequest } from '../services/apiClient';
import type { PromotionSummaryPayload } from '../../rebateEngine';

type RebateCategory = 'All' | 'Lottery' | 'Casino' | 'Slots';

export const RebatePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, hasDeposited, totalDepositAmount, applyServerUserSnapshot, showToast } = usePlatform();

  const [category, setCategory] = useState<RebateCategory>('All');
  const [summary, setSummary] = useState<PromotionSummaryPayload | null>(null);
  const [loading, setLoading] = useState(false);

  const loadSummary = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await apiRequest<{
        summary?: PromotionSummaryPayload;
        user?: typeof user;
        settledNow?: boolean;
      }>('/api/promotion/summary', { authScope: 'user' });
      if (res.ok && res.summary) {
        setSummary(res.summary);
        if (res.settledNow && res.user) {
          applyServerUserSnapshot(res.user);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [user, applyServerUserSnapshot]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const pendingRebate = Number(summary?.pendingCommission ?? 0);
  const todayRebate = Number(summary?.todayCommission ?? 0);
  const totalRebate = Number(summary?.settledCommission ?? 0);
  const history = summary?.settlementHistory ?? [];
  const rateLabel = summary?.rateLabels?.[0] ?? '0.6%';

  const handleRefreshRebate = () => {
    if (!hasDeposited || totalDepositAmount <= 0) {
      showToast('ডিপোজিট সম্পূর্ণ না করা পর্যন্ত কোনো রিবেট বা বোনাস ক্রেডিট হবে না।', 'error');
      return;
    }
    void loadSummary();
    if (pendingRebate <= 0) {
      showToast('Rebate auto-credits every 12 hours based on team betting volume.', 'info');
    } else {
      showToast('Pending rebate will auto-credit on the next 12-hour cycle.', 'info');
    }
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
          <h1 className="text-[17px] font-medium text-white">Rebate</h1>
          <button
            type="button"
            onClick={() => navigate('/rebate-ratio')}
            className="text-[12px] font-semibold text-white/95 hover:text-white underline underline-offset-2 cursor-pointer"
          >
            Ratio
          </button>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-3.5 pt-3 space-y-3.5">
        {/* Category Tiles */}
        <div className="grid grid-cols-4 gap-2">
          {[
            { id: 'All' as const, label: 'All', icon: LayoutGrid },
            { id: 'Lottery' as const, label: 'Lottery', icon: Gamepad2 },
            { id: 'Casino' as const, label: 'Casino', icon: Film },
            { id: 'Slots' as const, label: 'Slots', icon: Gamepad2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`rounded-xl py-2 px-2 flex flex-col items-center justify-center gap-1 text-[12px] transition-all cursor-pointer ${
                  active
                    ? 'l7-cta-gradient text-white font-semibold shadow-sm'
                    : 'bg-white border border-slate-200 text-[#061852] hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* All-Total Betting Rebate Summary Card */}
        <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[15px] font-bold text-[#061852]">
              {category}-Total betting rebate
            </div>
            <span className="rounded-md bg-[#061852] px-2 py-0.5 text-[11px] font-bold text-white">
              {summary?.rebateLabel ?? 'L0'} · {rateLabel}
            </span>
          </div>

          <div>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-[12px] font-medium text-[#E60012]">
              <span className="w-4 h-4 rounded-full bg-[#E60012] text-white flex items-center justify-center">
                <Check className="w-2.5 h-2.5 stroke-[3]" />
              </span>
              <span>12h Auto-Settlement · Live Count</span>
            </span>
          </div>

          <div className="flex items-center gap-2.5 pt-0.5">
            <img
              src="/assets/icons/rebate_gold_icon.png"
              alt=""
              aria-hidden="true"
              draggable={false}
              className="w-7 h-7 object-contain"
            />
            <span className="text-[22px] font-extrabold text-[#D97706] font-mono-num">
              {pendingRebate.toFixed(4)}
            </span>
          </div>

          {!hasDeposited || totalDepositAmount <= 0 ? (
            <div className="w-full rounded-md bg-rose-50 border border-rose-200 px-3 py-2 text-[12px] font-semibold text-[#E60012]">
              ডিপোজিট সম্পূর্ণ না করা পর্যন্ত রিবেট/কমিশন ব্যালেন্সে যোগ হবে না।
            </div>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/rebate-ratio')}
              className="w-full rounded-md bg-[#F3F6FB] border border-slate-200 px-3 py-2 text-left text-[12px] text-slate-600 hover:text-[#061852] cursor-pointer"
            >
              View 6-level rebate commission ratio (L0–L6)
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-lg bg-[#F3F6FB] border border-slate-200 p-3 space-y-1">
              <div className="text-[12px] text-slate-500">Today rebate</div>
              <div className="text-[17px] font-bold text-[#061852] font-mono-num">
                {todayRebate.toFixed(4)}
              </div>
            </div>
            <div className="rounded-lg bg-[#F3F6FB] border border-slate-200 p-3 space-y-1">
              <div className="text-[12px] text-slate-500">Total settled</div>
              <div className="text-[17px] font-bold text-[#061852] font-mono-num">
                {totalRebate.toFixed(2)}
              </div>
            </div>
          </div>

          <div className="text-[12px] text-slate-500">
            Automatic 6-level commission payout every 12 hours to deposited accounts
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleRefreshRebate}
            className="w-full py-3 rounded-full text-[15px] font-semibold transition-all cursor-pointer l7-cta-gradient text-white shadow-md hover:opacity-95 disabled:opacity-60"
          >
            {loading ? 'Refreshing...' : 'Sync Rebate Status'}
          </button>
        </div>

        {/* Rebate History */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <span className="w-1 h-4 rounded-full bg-[#E60012]" aria-hidden="true" />
            <h2 className="text-[16px] font-bold text-[#061852]">Rebate history</h2>
          </div>

          {history.length === 0 ? (
            <div className="rounded-xl bg-white border border-slate-200 p-6 text-center text-[13px] text-slate-500 shadow-sm">
              No settled rebate payouts yet. Invite members and complete a deposit to receive automatic 12-hour payouts.
            </div>
          ) : (
            history.map((item) => (
              <div
                key={item.id}
                className="rounded-xl bg-white border border-slate-200 p-4 shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                  <div>
                    <div className="text-[15px] font-bold text-[#061852]">12h Auto Rebate</div>
                    <div className="text-[12px] text-slate-500 font-mono-num mt-0.5">
                      {item.periodLabel}
                    </div>
                  </div>
                  <span className="text-[14px] font-semibold text-[#059669]">Completed</span>
                </div>

                <div className="relative pl-6 space-y-2 text-[13.5px]">
                  <span
                    className="pointer-events-none absolute left-[7px] top-2.5 bottom-2.5 border-l border-dashed border-slate-300"
                    aria-hidden="true"
                  />

                  <div className="relative flex items-center justify-between">
                    <span className="absolute -left-6 w-3.5 h-3.5 rounded-full border border-[#061852] bg-white flex items-center justify-center">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#061852]" />
                    </span>
                    <span className="text-slate-500">Levels included</span>
                    <span className="font-mono-num text-[#061852] font-semibold text-[12px]">
                      {Object.keys(item.levelBreakdown || {}).join(', ') || 'L1'}
                    </span>
                  </div>

                  <div className="relative flex items-center justify-between">
                    <span className="absolute -left-6 w-3.5 h-3.5 rounded-full border border-[#D97706] bg-white flex items-center justify-center">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" />
                    </span>
                    <span className="text-slate-500">Rebate amount</span>
                    <span className="font-mono-num text-[#D97706] font-bold">
                      ৳{Number(item.amount || 0).toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
