import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { ModalSheet } from '../components/ModalSheet';
import { usePlatform } from '../context/PlatformContext';

const ACTIVITY_BONUS_BANNERS = [
  {
    id: 'ads-fund' as const,
    image: '/assets/aistudio/IMG-20261216-WA0023_3bc0c01b.jpg',
    alt: 'L7 LOTTERY ADS FUND - Become BIG Agent in L7 LOTTERY!',
    caption: 'L7 LOTTERY ADS FUND · Become BIG Agent',
  },
  {
    id: 'wingo-6wins' as const,
    image: '/assets/aistudio/IMG-20261216-WA0019_a91650e8.jpg',
    alt: 'WinGo Bonus Consecutive 6 Wins Get 250',
    caption: 'WINGO BONUS · Consecutive 6 Wins Get ৳250',
  },
  {
    id: 'loss-bonus' as const,
    image: '/assets/aistudio/IMG-20261216-WA0022_e5ec0b1f.jpg',
    alt: 'L7 LOTTERY 15% Loss Bonus',
    caption: 'L7 LOTTERY · 15% Loss Bonus',
  },
  {
    id: 'weekly-bonus' as const,
    image: '/assets/aistudio/IMG-20261216-WA0020_121d264b.jpg',
    alt: 'L7 LOTTERY Weekly Bonus',
    caption: 'L7 LOTTERY · Weekly Bonus',
  },
];

export const ActivityPage: React.FC = () => {
  const navigate = useNavigate();
  const { todayBonus, totalBonus, claimDemoBonus, redeemGiftCode, showToast } = usePlatform();

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [giftModalOpen, setGiftModalOpen] = useState(false);
  const [attendanceOpen, setAttendanceOpen] = useState(false);
  const [bannerSheet, setBannerSheet] = useState<
    null | 'ads-fund' | 'wingo-6wins' | 'loss-bonus' | 'weekly-bonus'
  >(null);
  const [giftCode, setGiftCode] = useState('');
  const [giftBusy, setGiftBusy] = useState(false);
  const [checkedInToday, setCheckedInToday] = useState(false);

  const handleGiftRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = giftCode.trim().toUpperCase();
    if (!trimmed) {
      showToast('Please enter a valid gift code.', 'error');
      return;
    }
    setGiftBusy(true);
    try {
      const res = await redeemGiftCode(trimmed);
      if (res.ok) {
        setGiftCode('');
        setGiftModalOpen(false);
      } else {
        showToast(res.error || 'Failed to redeem gift code.', 'error');
      }
    } finally {
      setGiftBusy(false);
    }
  };

  return (
    <AppShell showBack>
      <div className="pb-8 bg-[#F3F6FB]">
        {/* Navy-to-Crimson Wave Bonus Header */}
        <div className="l7-hero-wave px-4 pt-4 pb-5 text-white text-center space-y-4">
          <div className="grid grid-cols-2">
            <div className="border-r border-white/25 pr-2">
              <div className="text-[12px] text-white/90 font-medium">Today&apos;s bonus</div>
              <div className="text-[22px] font-extrabold font-mono-num mt-1">
                ৳{todayBonus.toFixed(2)}
              </div>
            </div>
            <div className="pl-2">
              <div className="text-[12px] text-white/90 font-medium">Total bonus</div>
              <div className="text-[22px] font-extrabold font-mono-num mt-1">
                ৳{totalBonus.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDetailsOpen(true)}
            className="mx-auto inline-flex items-center justify-center rounded-full bg-white text-[#061852] px-9 py-2 text-[14px] font-bold shadow-sm active:scale-95 transition-transform cursor-pointer"
          >
            Bonus details
          </button>
        </div>

        {/* Thin Crimson Accent Line */}
        <div className="h-[2px] w-full bg-[#E60012]" aria-hidden="true" />

        <div className="px-3 pt-4 space-y-3.5">
          {/* 4 Activity Quick Icons Row */}
          <div className="grid grid-cols-4 gap-2 text-center">
            <button
              type="button"
              onClick={() => navigate('/activity-award')}
              className="flex flex-col items-center gap-2 group cursor-pointer"
            >
              <img
                src="/assets/icons/act_award.png"
                alt="Activity Award"
                draggable={false}
                className="w-12 h-12 rounded-xl object-cover ring-1 ring-rose-400/50 shadow-sm group-active:scale-95 transition-transform"
              />
              <span className="text-[11px] font-semibold text-[#0B1F5C] leading-tight">
                Activity Award
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/promotion')}
              className="flex flex-col items-center gap-2 group cursor-pointer"
            >
              <img
                src="/assets/icons/act_invite.png"
                alt="Invitation bonus"
                draggable={false}
                className="w-12 h-12 rounded-xl object-cover ring-1 ring-sky-400/50 shadow-sm group-active:scale-95 transition-transform"
              />
              <span className="text-[11px] font-semibold text-[#0B1F5C] leading-tight">
                Invitation bonus
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/rebate')}
              className="flex flex-col items-center gap-2 group cursor-pointer"
            >
              <img
                src="/assets/icons/act_rebate.png"
                alt="Betting rebate"
                draggable={false}
                className="w-12 h-12 rounded-xl object-cover ring-1 ring-amber-400/50 shadow-sm group-active:scale-95 transition-transform"
              />
              <span className="text-[11px] font-semibold text-[#0B1F5C] leading-tight">
                Betting rebate
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/super-jackpot')}
              className="flex flex-col items-center gap-2 group cursor-pointer"
            >
              <img
                src="/assets/icons/act_jackpot.png"
                alt="Super Jackpot"
                draggable={false}
                className="w-12 h-12 rounded-xl object-cover ring-1 ring-emerald-400/50 shadow-sm group-active:scale-95 transition-transform"
              />
              <span className="text-[11px] font-semibold text-[#0B1F5C] leading-tight">
                Super Jackpot
              </span>
            </button>
          </div>

          {/* 2 Illustrated Cards: Gifts & Attendance bonus */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => navigate('/gift')}
              className="rounded-xl bg-white overflow-hidden shadow-sm border border-slate-200 text-left flex flex-col active:scale-[0.99] transition-transform cursor-pointer"
            >
              <img
                src="/assets/icons/act_gifts_art.png"
                alt="Gifts"
                draggable={false}
                className="w-full h-28 object-cover block"
              />
              <div className="p-3 flex-1">
                <div className="text-[15px] font-bold text-[#061852]">Gifts</div>
                <div className="text-[11px] text-slate-500 mt-1 leading-snug">
                  Enter the redemption code to receive gift rewards
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('/attendance')}
              className="rounded-xl bg-white overflow-hidden shadow-sm border border-slate-200 text-left flex flex-col active:scale-[0.99] transition-transform cursor-pointer"
            >
              <img
                src="/assets/icons/act_attendance_art.png"
                alt="Attendance bonus"
                draggable={false}
                className="w-full h-28 object-cover block"
              />
              <div className="p-3 flex-1">
                <div className="text-[15px] font-bold text-[#061852]">Attendance bonus</div>
                <div className="text-[11px] text-slate-500 mt-1 leading-snug">
                  The more consecutive days you sign in, the higher the reward will be.
                </div>
              </div>
            </button>
          </div>

          {/* Scrollable Stacked Bonus Banners */}
          <div className="space-y-3 pt-0.5">
            {ACTIVITY_BONUS_BANNERS.map((banner) => (
              <button
                key={banner.id}
                type="button"
                onClick={() => setBannerSheet(banner.id)}
                className="w-full rounded-2xl bg-white overflow-hidden shadow-sm border border-slate-200 text-left active:scale-[0.99] transition-transform cursor-pointer block"
              >
                <img
                  src={banner.image}
                  alt={banner.alt}
                  referrerPolicy="no-referrer"
                  className="w-full h-auto block select-none"
                  draggable={false}
                />
                <div className="px-3.5 py-2.5 bg-white border-t border-slate-200">
                  <div className="text-[13.5px] font-bold text-[#061852] leading-snug">
                    {banner.caption}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bonus Details Sheet */}
      <ModalSheet open={detailsOpen} onClose={() => setDetailsOpen(false)} title="Bonus Details (Demo)" tone="light">
        <div className="space-y-3 text-xs text-slate-600">
          <div className="flex justify-between py-2 border-b border-slate-200">
            <span>Today&apos;s Demo Bonus</span>
            <span className="font-bold text-[#061852] font-mono-num">৳{todayBonus.toFixed(2)}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-slate-200">
            <span>Cumulative Bonus</span>
            <span className="font-bold text-[#E60012] font-mono-num">৳{totalBonus.toFixed(2)}</span>
          </div>
          <p className="text-[11px] text-slate-500">
            Tap any of the 4 Activity icons, Attendance Bonus, First Deposit Bonus, or Mysterious Gift
            to claim simulated rewards.
          </p>
        </div>
      </ModalSheet>

      {/* Gift Redeem Sheet */}
      <ModalSheet open={giftModalOpen} onClose={() => setGiftModalOpen(false)} title="Redeem Demo Gift" tone="light">
        <form onSubmit={handleGiftRedeem} className="space-y-3">
          <label className="block text-xs font-semibold text-[#061852]">
            Enter Gift Code (Demo code: L7GIFT88)
          </label>
          <input
            type="text"
            value={giftCode}
            onChange={(e) => setGiftCode(e.target.value)}
            placeholder="Enter gift code"
            className="w-full rounded-xl bg-[#F3F6FB] border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-[#061852] focus:outline-none focus:border-[#061852]"
          />
          <button
            type="submit"
            disabled={giftBusy}
            className="w-full py-2.5 rounded-full l7-cta-gradient text-white text-sm font-bold cursor-pointer disabled:opacity-60"
          >
            {giftBusy ? 'Checking...' : 'Redeem Gift Code'}
          </button>
        </form>
      </ModalSheet>

      {/* Attendance Bonus Sheet */}
      <ModalSheet
        open={attendanceOpen}
        onClose={() => setAttendanceOpen(false)}
        title="Attendance Bonus (7-Day Streak)"
        tone="light"
      >
        <div className="space-y-3">
          <div className="grid grid-cols-4 gap-2">
            {[10, 20, 30, 50, 80, 120, 200].map((amt, i) => (
              <div
                key={amt}
                className={`rounded-xl p-2 text-center border ${
                  i === 0 && checkedInToday
                    ? 'border-emerald-300 bg-emerald-50'
                    : 'border-slate-200 bg-[#F3F6FB]'
                }`}
              >
                <div className="text-[10px] font-semibold text-slate-600">Day {i + 1}</div>
                <div className="text-xs font-extrabold text-[#E60012] font-mono-num mt-0.5">
                  ৳{amt}
                </div>
              </div>
            ))}
          </div>
          <button
            type="button"
            disabled={checkedInToday}
            onClick={() => {
              if (claimDemoBonus(10, 'Attendance Day 1')) {
                setCheckedInToday(true);
                setAttendanceOpen(false);
              }
            }}
            className={`w-full py-2.5 rounded-full text-sm font-bold cursor-pointer ${
              checkedInToday
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                : 'l7-cta-gradient text-white'
            }`}
          >
            {checkedInToday ? 'Checked in Today' : 'Claim Day 1 (৳10.00)'}
          </button>
        </div>
      </ModalSheet>

      {/* L7 ADS FUND Sheet */}
      <ModalSheet
        open={bannerSheet === 'ads-fund'}
        onClose={() => setBannerSheet(null)}
        title="L7 LOTTERY ADS FUND"
        tone="light"
      >
        <div className="space-y-3 text-xs text-slate-600">
          <p>
            Become a BIG Agent in L7 LOTTERY and earn tiered invite rewards from 10 invites (৳1,000)
            up to 200 invites (৳25,000).
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setBannerSheet(null);
                navigate('/promotion');
              }}
              className="py-2.5 rounded-full l7-cta-gradient text-white font-bold cursor-pointer"
            >
              View Promotion
            </button>
            <button
              type="button"
              onClick={() => {
                if (claimDemoBonus(100, 'ADS Fund Agent Bonus')) {
                  setBannerSheet(null);
                }
              }}
              className="py-2.5 rounded-full border border-[#061852]/40 text-[#061852] font-bold cursor-pointer hover:bg-slate-50"
            >
              Claim ৳100 Demo
            </button>
          </div>
        </div>
      </ModalSheet>

      {/* WinGo Consecutive 6 Wins Bonus Sheet */}
      <ModalSheet
        open={bannerSheet === 'wingo-6wins'}
        onClose={() => setBannerSheet(null)}
        title="WinGo Bonus · Consecutive 6 Wins"
        tone="light"
      >
        <div className="space-y-3 text-xs text-slate-600">
          <p>
            Minimum bet 20TK in WinGo Game. Win 6 consecutive rounds on the same day to claim ৳250
            bonus.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setBannerSheet(null);
                navigate('/wingo');
              }}
              className="py-2.5 rounded-full l7-cta-gradient text-white font-bold cursor-pointer"
            >
              Play WinGo
            </button>
            <button
              type="button"
              onClick={() => {
                if (claimDemoBonus(250, 'WinGo 6 Consecutive Wins Bonus')) {
                  setBannerSheet(null);
                }
              }}
              className="py-2.5 rounded-full border border-[#061852]/40 text-[#061852] font-bold cursor-pointer hover:bg-slate-50"
            >
              Claim ৳250 Demo
            </button>
          </div>
        </div>
      </ModalSheet>

      {/* 15% Loss Bonus Sheet */}
      <ModalSheet
        open={bannerSheet === 'loss-bonus'}
        onClose={() => setBannerSheet(null)}
        title="L7 LOTTERY · 15% Loss Bonus"
        tone="light"
      >
        <div className="space-y-3 text-xs text-slate-600">
          <p>
            Get 15% Loss Bonus recovery on qualifying gameplay rounds to keep playing with confidence.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setBannerSheet(null);
                navigate('/deposit');
              }}
              className="py-2.5 rounded-full l7-cta-gradient text-white font-bold cursor-pointer"
            >
              Go to Deposit
            </button>
            <button
              type="button"
              onClick={() => {
                if (claimDemoBonus(150, '15% Loss Bonus')) {
                  setBannerSheet(null);
                }
              }}
              className="py-2.5 rounded-full border border-[#061852]/40 text-[#061852] font-bold cursor-pointer hover:bg-slate-50"
            >
              Claim ৳150 Demo
            </button>
          </div>
        </div>
      </ModalSheet>

      {/* Weekly Bonus Sheet */}
      <ModalSheet
        open={bannerSheet === 'weekly-bonus'}
        onClose={() => setBannerSheet(null)}
        title="L7 LOTTERY · Weekly Bonus"
        tone="light"
      >
        <div className="space-y-3 text-xs text-slate-600">
          <p>
            Weekly Deposit Bonus claimed every Monday: ৳2,000–4,999 → ৳250, ৳5,000–10,999 → ৳750,
            ৳11,000+ → ৳1,500.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setBannerSheet(null);
                navigate('/deposit');
              }}
              className="py-2.5 rounded-full l7-cta-gradient text-white font-bold cursor-pointer"
            >
              Go to Deposit
            </button>
            <button
              type="button"
              onClick={() => {
                if (claimDemoBonus(250, 'Weekly Bonus')) {
                  setBannerSheet(null);
                }
              }}
              className="py-2.5 rounded-full border border-[#061852]/40 text-[#061852] font-bold cursor-pointer hover:bg-slate-50"
            >
              Claim ৳250 Demo
            </button>
          </div>
        </div>
      </ModalSheet>
    </AppShell>
  );
};
