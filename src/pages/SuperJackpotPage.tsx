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
    <div className="min-h-screen bg-[#060A1F] text-white pb-8">
      <header className="sticky top-0 z-30 bg-[#0B1238] text-white border-b border-[#1D2C73]">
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
            className="w-full py-2.5 rounded-full bg-[#0C1338] border border-[#1D2C73] text-[#9BA8D6] text-[14.5px] font-medium flex items-center justify-center gap-2 cursor-pointer hover:text-white"
          >
            <LayoutGrid className="w-4 h-4 text-[#38BDF8]" />
            <span>Receive in batches</span>
          </button>

          {/* Rule & Winning star 2-Column Pills */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setRuleOpen(true)}
              className="rounded-xl bg-[#0C1338] border border-[#1D2C73] py-3 px-4 flex items-center justify-center gap-2.5 shadow-[0_6px_18px_rgba(2,5,20,0.6)] hover:bg-[#131E54] cursor-pointer"
            >
              <div className="w-8 h-8 rounded-lg bg-[#080D29] border border-[#F59E0B]/45 p-1 flex items-center justify-center shrink-0">
                <img
                  src="/assets/icons/jackpot_rule_icon.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="text-[14.5px] font-medium text-white">Rule</span>
            </button>

            <button
              type="button"
              onClick={() => setStarOpen(true)}
              className="rounded-xl bg-[#0C1338] border border-[#1D2C73] py-3 px-4 flex items-center justify-center gap-2.5 shadow-[0_6px_18px_rgba(2,5,20,0.6)] hover:bg-[#131E54] cursor-pointer"
            >
              <div className="w-8 h-8 rounded-lg bg-[#080D29] border border-[#A855F7]/45 p-1 flex items-center justify-center shrink-0">
                <img
                  src="/assets/icons/jackpot_star_icon.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="text-[14.5px] font-medium text-white">Winning star</span>
            </button>
          </div>

          {/* Empty State Card */}
          <div className="rounded-xl bg-[#0C1338] border border-[#1D2C73] px-4 py-10 text-center shadow-[0_6px_18px_rgba(2,5,20,0.6)] space-y-2">
            <img
              src="/assets/icons/empty_scroll_grey.png"
              alt="No jackpot yet"
              draggable={false}
              className="w-52 mx-auto object-contain opacity-75"
            />
            <div className="text-[14px] text-[#9BA8D6]">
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

      <ModalSheet open={ruleOpen} onClose={() => setRuleOpen(false)} title="Super Jackpot Rules">
        <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
          <p>1. Hit a Super Jackpot multiplier in eligible Slots or Lottery rounds to unlock an extra bonus.</p>
          <p>2. Rewards remain claimable for 30 days after triggering.</p>
          <p>3. A minimum deposit is required before claiming bonus rewards.</p>
        </div>
      </ModalSheet>

      <ModalSheet open={starOpen} onClose={() => setStarOpen(false)} title="Winning Star">
        <div className="space-y-2 text-xs text-slate-300">
          <div className="rounded-xl bg-[#131E54] p-3 flex items-center justify-between">
            <span className="font-bold text-white">91****482</span>
            <span className="font-mono-num font-bold text-[#FBBF24]">৳5,000.00</span>
          </div>
          <div className="rounded-xl bg-[#131E54] p-3 flex items-center justify-between">
            <span className="font-bold text-white">88****193</span>
            <span className="font-mono-num font-bold text-[#FBBF24]">৳2,500.00</span>
          </div>
        </div>
      </ModalSheet>
    </div>
  );
};
