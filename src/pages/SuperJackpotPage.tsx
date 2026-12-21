import React, { useState } from 'react';
import { ChevronLeft, LayoutGrid } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ModalSheet } from '../components/ModalSheet';
import { usePlatform } from '../context/PlatformContext';

export const SuperJackpotPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = usePlatform();

  const [ruleOpen, setRuleOpen] = useState(false);
  const [starOpen, setStarOpen] = useState(false);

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
          <h1 className="text-[17px] font-medium text-white">Super Jackpot</h1>
          <span className="w-[38px]" aria-hidden="true" />
        </div>
      </header>

      <div className="max-w-4xl mx-auto">
        {/* Signature LOTTERY7 Hero Wave Banner */}
        <div className="relative overflow-hidden l7-hero-wave text-white px-4 py-5">
          <img
            src="/assets/icons/jackpot_hero_art.png"
            alt=""
            aria-hidden="true"
            draggable={false}
            className="pointer-events-none absolute right-0 top-0 h-full w-auto object-contain opacity-95"
          />
          <div className="relative z-10 max-w-[66%] space-y-2.5">
            <h2 className="text-[20px] font-bold leading-tight drop-shadow-sm">Super Jackpot</h2>
            <p className="text-[12px] text-white/95 leading-snug">
              When you get the Super Jackpot in 【Slots】 Can get 1 additional bonus
            </p>
            <p className="text-[12px] text-white/95 leading-snug">
              The reward is valid for 30 day, and you will not be able to claim it after it expires!
            </p>
          </div>
        </div>

        <div className="px-3.5 pt-3.5 space-y-3">
          {/* Receive in batches Button */}
          <button
            type="button"
            onClick={() => showToast('No claimable Super Jackpot rewards right now.', 'info')}
            className="w-full py-2.5 rounded-full bg-white border border-slate-200 text-slate-600 text-[14.5px] font-medium flex items-center justify-center gap-2 cursor-pointer hover:text-[#061852] shadow-sm"
          >
            <LayoutGrid className="w-4 h-4 text-[#E60012]" />
            <span>Receive in batches</span>
          </button>

          {/* Rule & Winning star 2-Column Pills */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setRuleOpen(true)}
              className="rounded-xl bg-white border border-slate-200 py-3 px-4 flex items-center justify-center gap-2.5 shadow-sm hover:bg-slate-50 cursor-pointer"
            >
              <div className="w-8 h-8 rounded-lg bg-[#F3F6FB] border border-amber-200 p-1 flex items-center justify-center shrink-0">
                <img
                  src="/assets/icons/jackpot_rule_icon.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="text-[14.5px] font-medium text-[#061852]">Rule</span>
            </button>

            <button
              type="button"
              onClick={() => setStarOpen(true)}
              className="rounded-xl bg-white border border-slate-200 py-3 px-4 flex items-center justify-center gap-2.5 shadow-sm hover:bg-slate-50 cursor-pointer"
            >
              <div className="w-8 h-8 rounded-lg bg-[#F3F6FB] border border-rose-200 p-1 flex items-center justify-center shrink-0">
                <img
                  src="/assets/icons/jackpot_star_icon.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="text-[14.5px] font-medium text-[#061852]">Winning star</span>
            </button>
          </div>

          {/* Empty State Card */}
          <div className="rounded-xl bg-white border border-slate-200 px-4 py-10 text-center shadow-sm space-y-2">
            <img
              src="/assets/icons/empty_scroll_grey.png"
              alt="No jackpot yet"
              draggable={false}
              className="w-52 mx-auto object-contain opacity-80"
            />
            <div className="text-[14px] text-slate-500">
              You don&apos;t have a big jackpot yet, let&apos;s bet
            </div>
          </div>

          {/* Bottom Go bet CTA */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => navigate('/wingo')}
              className="w-full py-3 rounded-full l7-cta-gradient text-white text-[15px] font-semibold shadow-md hover:opacity-95 cursor-pointer"
            >
              Go bet
            </button>
          </div>
        </div>
      </div>

      <ModalSheet
        open={ruleOpen}
        onClose={() => setRuleOpen(false)}
        title="Super Jackpot Rules"
        tone="light"
      >
        <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
          <p>1. Hit a Super Jackpot multiplier in eligible Slots or Lottery rounds to unlock an extra bonus.</p>
          <p>2. Rewards remain claimable for 30 days after triggering.</p>
          <p>3. A minimum deposit is required before claiming bonus rewards.</p>
        </div>
      </ModalSheet>

      <ModalSheet
        open={starOpen}
        onClose={() => setStarOpen(false)}
        title="Winning Star"
        tone="light"
      >
        <div className="space-y-2 text-xs text-slate-600">
          <div className="rounded-xl bg-[#F3F6FB] border border-slate-200 p-3 flex items-center justify-between">
            <span className="font-bold text-[#061852]">91****482</span>
            <span className="font-mono-num font-bold text-[#D97706]">৳5,000.00</span>
          </div>
          <div className="rounded-xl bg-[#F3F6FB] border border-slate-200 p-3 flex items-center justify-between">
            <span className="font-bold text-[#061852]">88****193</span>
            <span className="font-mono-num font-bold text-[#D97706]">৳2,500.00</span>
          </div>
        </div>
      </ModalSheet>
    </div>
  );
};
