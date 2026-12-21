import React, { useState } from 'react';
import { Check, ChevronLeft, Film, Gamepad2, LayoutGrid } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePlatform } from '../context/PlatformContext';

type RebateCategory = 'All' | 'Lottery' | 'Casino' | 'Slots';

const INITIAL_REBATE_HISTORY = [
  {
    id: 'rb-1',
    category: 'Lottery',
    time: '2026-12-12 00:04:56',
    status: 'Completed',
    bettingRebate: 161,
    rate: '0.2%',
    amount: 0.32,
  },
  {
    id: 'rb-2',
    category: 'Lottery',
    time: '2026-12-11 23:02:39',
    status: 'Completed',
    bettingRebate: 762,
    rate: '0.2%',
    amount: 1.52,
  },
];

export const RebatePage: React.FC = () => {
  const navigate = useNavigate();
  const { bets, claimDemoBonus, showToast } = usePlatform();

  const [category, setCategory] = useState<RebateCategory>('All');
  const [claimedTotal, setClaimedTotal] = useState(26.28);
  const [todayRebate, setTodayRebate] = useState(0);
  const [history, setHistory] = useState(INITIAL_REBATE_HISTORY);
  const [claimedFromBets, setClaimedFromBets] = useState(0);

  const betVolume = bets.reduce((acc, b) => acc + b.amount, 0);
  const claimable = Math.max(0, Number(((betVolume - claimedFromBets) * 0.006).toFixed(2)));

  const handleOneClickRebate = () => {
    if (claimable <= 0) {
      showToast('Place bets first to accumulate real-time rebate!', 'info');
      return;
    }
    const ok = claimDemoBonus(claimable, 'One-Click Rebate');
    if (ok) {
      setClaimedFromBets(betVolume);
      setTodayRebate((v) => Number((v + claimable).toFixed(2)));
      setClaimedTotal((v) => Number((v + claimable).toFixed(2)));
      setHistory((prev) => [
        {
          id: `rb-${Date.now()}`,
          category: category === 'All' ? 'Lottery' : category,
          time: new Date().toISOString().slice(0, 19).replace('T', ' '),
          status: 'Completed',
          bettingRebate: Math.round(betVolume),
          rate: '0.6%',
          amount: claimable,
        },
        ...prev,
      ]);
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
          <span className="w-[38px]" aria-hidden="true" />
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
          <div className="text-[15px] font-bold text-[#061852]">
            {category}-Total betting rebate
          </div>

          <div>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-[12px] font-medium text-[#E60012]">
              <span className="w-4 h-4 rounded-full bg-[#E60012] text-white flex items-center justify-center">
                <Check className="w-2.5 h-2.5 stroke-[3]" />
              </span>
              <span>Real-time count</span>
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
              {claimable.toFixed(2)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigate('/vip')}
            className="w-full rounded-md bg-[#F3F6FB] border border-slate-200 px-3 py-2 text-left text-[12px] text-slate-600 hover:text-[#061852] cursor-pointer"
          >
            Upgrade VIP level to increase rebate rate
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-lg bg-[#F3F6FB] border border-slate-200 p-3 space-y-1">
              <div className="text-[12px] text-slate-500">Today rebate</div>
              <div className="text-[17px] font-bold text-[#061852] font-mono-num">
                {todayRebate}
              </div>
            </div>
            <div className="rounded-lg bg-[#F3F6FB] border border-slate-200 p-3 space-y-1">
              <div className="text-[12px] text-slate-500">Total rebate</div>
              <div className="text-[17px] font-bold text-[#061852] font-mono-num">
                {claimedTotal.toFixed(2)}
              </div>
            </div>
          </div>

          <div className="text-[12px] text-slate-500">
            Automatic code washing at 01:00:00 every morning
          </div>

          <button
            type="button"
            onClick={handleOneClickRebate}
            className={`w-full py-3 rounded-full text-[15px] font-semibold transition-all cursor-pointer ${
              claimable > 0
                ? 'l7-cta-gradient text-white shadow-md hover:opacity-95'
                : 'bg-slate-200 border border-slate-300 text-slate-500'
            }`}
          >
            One-Click Rebate
          </button>
        </div>

        {/* Rebate History */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <span className="w-1 h-4 rounded-full bg-[#E60012]" aria-hidden="true" />
            <h2 className="text-[16px] font-bold text-[#061852]">Rebate history</h2>
          </div>

          {history.map((item) => (
            <div
              key={item.id}
              className="rounded-xl bg-white border border-slate-200 p-4 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <div>
                  <div className="text-[15px] font-bold text-[#061852]">{item.category}</div>
                  <div className="text-[12px] text-slate-500 font-mono-num mt-0.5">{item.time}</div>
                </div>
                <span className="text-[14px] font-semibold text-[#059669]">{item.status}</span>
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
                  <span className="text-slate-500">Betting rebate</span>
                  <span className="font-mono-num text-[#061852] font-semibold">{item.bettingRebate}</span>
                </div>

                <div className="relative flex items-center justify-between">
                  <span className="absolute -left-6 w-3.5 h-3.5 rounded-full border border-[#E60012] bg-white flex items-center justify-center">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#E60012]" />
                  </span>
                  <span className="text-slate-500">Rebate rate</span>
                  <span className="font-mono-num text-[#E60012] font-semibold">{item.rate}</span>
                </div>

                <div className="relative flex items-center justify-between">
                  <span className="absolute -left-6 w-3.5 h-3.5 rounded-full border border-[#D97706] bg-white flex items-center justify-center">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" />
                  </span>
                  <span className="text-slate-500">Rebate amount</span>
                  <span className="font-mono-num text-[#D97706] font-bold">{item.amount.toFixed(2)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
