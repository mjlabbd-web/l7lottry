import React, { useEffect, useState } from 'react';
import { ChevronLeft, Club, Gamepad2, Tv, Trophy, CircleDot } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { REBATE_TIERS } from '../../rebateEngine';
import { apiRequest } from '../services/apiClient';
import { usePlatform } from '../context/PlatformContext';

type RatioCategory = 'Lottery' | 'Casino' | 'Sports' | 'Rummy' | 'Slots';

const CATEGORIES: { id: RatioCategory; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'Lottery', label: 'Lottery', icon: CircleDot },
  { id: 'Casino', label: 'Casino', icon: Tv },
  { id: 'Sports', label: 'Sports', icon: Trophy },
  { id: 'Rummy', label: 'Rummy', icon: Club },
  { id: 'Slots', label: 'Slots', icon: Gamepad2 },
];

export const RebateRatioPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = usePlatform();
  const [category, setCategory] = useState<RatioCategory>('Lottery');
  const [currentLevel, setCurrentLevel] = useState<number>(0);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void apiRequest<{ summary?: { rebateLevel?: number } }>('/api/promotion/summary').then((res) => {
      if (active && res.ok && typeof res.summary?.rebateLevel === 'number') {
        setCurrentLevel(res.summary.rebateLevel);
      }
    });
    return () => {
      active = false;
    };
  }, [user?.id]);

  return (
    <div className="min-h-screen bg-[#F3F6FB] text-[#0B1F5C] pb-10">
      {/* Website Navy/Crimson Header */}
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
          <h1 className="text-[17px] font-semibold text-white">Rebate ratio</h1>
          <span className="w-10" aria-hidden="true" />
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-3 pt-3 space-y-3">
        {/* Category Tabs matching website theme */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {CATEGORIES.map((tab) => {
            const Icon = tab.icon;
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`shrink-0 min-w-[92px] rounded-xl px-3.5 py-2 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer border ${
                  active
                    ? 'l7-cta-gradient text-white border-[#E60012] shadow-sm'
                    : 'bg-white border-slate-200 text-[#061852] hover:bg-slate-50'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'text-white' : 'text-[#061852]/70'}`} />
                <span className={`text-[12.5px] leading-none ${active ? 'font-bold text-white' : 'font-medium'}`}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* 12-hour Auto Settlement Info Bar */}
        <div className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 text-[11.5px] text-[#0B1F5C] shadow-xs flex items-center justify-between gap-2">
          <span>
            6-level referral commission settles automatically every <b>12 hours</b>.
          </span>
          <span className="shrink-0 rounded-full bg-[#061852] text-white px-2.5 py-0.5 font-extrabold text-[11px]">
            Level {`L${currentLevel}`}
          </span>
        </div>

        {/* L0 through L6 Rebate Ratio Cards in Website Theme */}
        <div className="space-y-3">
          {REBATE_TIERS.map((tier) => {
            const isCurrent = tier.level === currentLevel;
            return (
              <div
                key={tier.level}
                className={`rounded-xl bg-white p-4 shadow-sm border ${
                  isCurrent ? 'border-[#E60012] ring-1 ring-[#E60012]/30' : 'border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[15.5px] font-semibold text-[#061852]">
                      Rebate level
                    </span>
                    <span className="text-[21px] font-black italic text-[#E60012] tracking-tight leading-none">
                      {tier.label}
                    </span>
                  </div>
                  {isCurrent && (
                    <span className="rounded-full bg-[#E60012] text-white text-[10px] font-bold px-2.5 py-0.5">
                      Current
                    </span>
                  )}
                </div>

                {/* Vertical ring-dot connector list matching screenshot */}
                <div className="relative space-y-2.5">
                  <span
                    className="pointer-events-none absolute left-[6.5px] top-3 bottom-3 border-l border-dashed border-[#061852]/35"
                    aria-hidden="true"
                  />
                  {tier.rateLabels.map((rateText, idx) => (
                    <div
                      key={idx}
                      className="relative flex items-center justify-between gap-3 pl-6 text-[13.5px]"
                    >
                      <span
                        className="pointer-events-none absolute left-0 w-[14px] h-[14px] rounded-full border border-[#E60012] bg-rose-50 flex items-center justify-center"
                        aria-hidden="true"
                      >
                        <span className="w-[6px] h-[6px] rounded-full bg-[#061852]" />
                      </span>
                      <span className="text-slate-600 leading-snug">
                        {idx + 1} level lower level commission rebate
                      </span>
                      <span className="font-mono-num font-bold text-[#061852] shrink-0">
                        {rateText}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
