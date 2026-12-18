import React, { useState } from 'react';
import { ChevronLeft, History, Wallet } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ModalSheet } from '../components/ModalSheet';
import { usePlatform } from '../context/PlatformContext';

const DAILY_MISSIONS = [
  { id: 'm1000', target: 1000, reward: 10 },
  { id: 'm10000', target: 10000, reward: 80 },
  { id: 'm100000', target: 100000, reward: 500 },
];

export const ActivityAwardPage: React.FC = () => {
  const navigate = useNavigate();
  const { bets, claimDemoBonus, showToast } = usePlatform();

  const [claimedIds, setClaimedIds] = useState<string[]>([]);
  const [recordOpen, setRecordOpen] = useState(false);

  const todayBetTotal = bets.reduce((acc, b) => acc + b.amount, 0);

  const handleMissionAction = (id: string, target: number, reward: number) => {
    if (claimedIds.includes(id)) {
      showToast('Reward already claimed for this mission.', 'info');
      return;
    }
    if (todayBetTotal < target) {
      navigate('/wingo');
      return;
    }
    if (claimDemoBonus(reward, `Activity Award (৳${target} mission)`)) {
      setClaimedIds((prev) => [...prev, id]);
    }
  };

  return (
    <div className="min-h-screen bg-[#060A1F] text-slate-100 pb-8">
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

          <button
            type="button"
            onClick={() => setRecordOpen(true)}
            className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#DCE7FF] hover:text-white cursor-pointer"
          >
            <History className="w-4 h-4 text-[#38BDF8]" />
            <span>Collection record</span>
          </button>
        </div>
      </header>

      <div className="max-w-4xl mx-auto">
        {/* L7 Royal Blue Activity Award Hero Banner */}
        <div className="relative overflow-hidden coral-banner-gradient text-white px-4 py-5 border-b border-[#1D2C73]">
          <img
            src="/assets/icons/award_hero_art.png"
            alt=""
            aria-hidden="true"
            draggable={false}
            className="pointer-events-none absolute right-0 top-0 h-full w-auto object-contain opacity-90"
          />
          <div className="relative z-10 max-w-[66%] space-y-2">
            <h1 className="text-[20px] font-bold leading-tight">Activity Award</h1>
            <p className="text-[12px] text-white/95 leading-snug">
              Complete weekly/daily tasks to receive rich rewards
              <br />
              Weekly rewards cannot be accumulated to the next week, and daily rewards cannot be
              accumulated to the next day.
            </p>
          </div>
        </div>

        <div className="px-3.5 pt-3.5 space-y-3">
          <div>
            <span className="inline-block rounded-full coral-gradient px-5 py-2 text-[14px] font-semibold text-white shadow-sm border border-[#38BDF8]/30">
              Daily mission
            </span>
          </div>

          {DAILY_MISSIONS.map((m) => {
            const progress = Math.min(m.target, Math.round(todayBetTotal));
            const reached = todayBetTotal >= m.target;
            const claimed = claimedIds.includes(m.id);

            return (
              <div
                key={m.id}
                className="rounded-xl bg-[#0C1338] border border-[#1D2C73] overflow-hidden shadow-md"
              >
                <div className="flex items-center justify-between pr-3.5 border-b border-white/10">
                  <span className="rounded-br-xl bg-[#1EA3EC] px-6 py-1.5 text-[14px] font-semibold text-white">
                    Daily mission
                  </span>
                  <span
                    className={`text-[13.5px] font-medium ${
                      claimed ? 'text-[#25C16F]' : reached ? 'text-[#FFD13B]' : 'text-[#9BA8D6]'
                    }`}
                  >
                    {claimed ? 'Claimed' : reached ? 'Ready to claim' : 'Unfinished'}
                  </span>
                </div>

                <div className="p-3.5 space-y-3">
                  <div className="flex items-center gap-2.5 text-[14px]">
                    <img
                      src="/assets/icons/award_ball8.png"
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      className="w-7 h-7 rounded-full object-contain shrink-0"
                    />
                    <span className="text-slate-200">Daily betting bonus</span>
                    <span className="font-mono-num text-[#38BDF8] font-semibold">
                      {progress}/{m.target}
                    </span>
                  </div>

                  <div className="rounded-lg bg-[#080D29] border border-[#1D2C73] px-3 py-2 text-[13px] text-[#B8C5EE]">
                    Daily betting bonus
                  </div>

                  <div className="flex items-center justify-between text-[13.5px]">
                    <span className="text-[#9BA8D6]">Award amount</span>
                    <span className="inline-flex items-center gap-1.5 font-mono-num font-semibold text-[#FFD13B]">
                      <Wallet className="w-4 h-4 text-[#38BDF8]" />
                      <span>৳{m.reward.toFixed(2)}</span>
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleMissionAction(m.id, m.target, m.reward)}
                    className={`w-full py-2.5 rounded-full text-[14px] font-semibold transition-all cursor-pointer ${
                      claimed
                        ? 'bg-[#080D29] text-slate-400 border border-[#1D2C73]'
                        : reached
                        ? 'l7-cta-gradient text-white shadow-md'
                        : 'border border-[#38BDF8]/60 text-[#60C5FF] bg-[#080D29] hover:bg-[#131E54]'
                    }`}
                  >
                    {claimed ? 'Received' : reached ? 'Receive' : 'to complete'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <ModalSheet
        open={recordOpen}
        onClose={() => setRecordOpen(false)}
        title="Collection record"
      >
        <div className="text-xs text-slate-300">
          {claimedIds.length === 0 ? (
            <div className="py-6 text-center text-slate-400">No mission rewards collected yet.</div>
          ) : (
            <div className="space-y-2">
              {DAILY_MISSIONS.filter((m) => claimedIds.includes(m.id)).map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl bg-[#131E54] p-3 flex items-center justify-between"
                >
                  <span className="font-bold text-white">Daily mission (৳{m.target})</span>
                  <span className="font-mono-num font-bold text-[#16B964]">
                    +৳{m.reward.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </ModalSheet>
    </div>
  );
};
