import React, { useState } from 'react';
import { ChevronRight, Copy, Share2, Users } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { ModalSheet } from '../components/ModalSheet';
import { usePlatform } from '../context/PlatformContext';

export const PromotionPage: React.FC = () => {
  const { user, siteSettings, showToast } = usePlatform();
  const inviteCode = user?.inviteCode || siteSettings.defaultInviteCode || '97971872597';
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://lottery7.site';
  const inviteUrl = `${origin}/#/auth?tab=register&invite=${encodeURIComponent(inviteCode)}`;

  const [activeSheet, setActiveSheet] = useState<
    null | 'invite' | 'partner' | 'subordinate' | 'commission'
  >(null);

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    showToast(`${label} copied: ${text}`, 'success');
  };

  return (
    <AppShell>
      <div className="pb-8 bg-[#060A1F]">
        {/* Red-to-Blue Diagonal Wave Hero */}
        <div className="relative overflow-hidden l7-hero-wave px-4 pt-5 pb-20 text-center text-white">
          <svg
            viewBox="0 0 400 180"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 w-full h-full opacity-25"
            aria-hidden="true"
          >
            <path d="M-20,160 C80,30 220,10 420,140" fill="none" stroke="#FFFFFF" strokeWidth="42" opacity="0.14" />
            <path d="M40,-20 C160,120 260,140 420,20" fill="none" stroke="#FFFFFF" strokeWidth="26" opacity="0.12" />
          </svg>

          <div className="relative space-y-2">
            <div className="text-[28px] font-bold font-mono-num leading-none">0</div>
            <div>
              <span className="inline-block rounded-full bg-[#0C1338] px-5 py-1 text-[13px] font-medium text-[#79A6FF] shadow-xs border border-[#1D2C73]">
                Yesterday&apos;s total commission
              </span>
            </div>
            <p className="text-[12px] font-medium text-white/95">
              Upgrade the level to increase commission income
            </p>
          </div>
        </div>

        <div className="relative z-10 px-3 -mt-16 space-y-3.5">
          {/* Direct Subordinates vs Team Subordinates Deep Navy Card */}
          <div className="rounded-2xl bg-[#0C1338] overflow-hidden shadow-lg border border-[#1D2C73]">
            <div className="grid grid-cols-2 bg-[#1D2D82] text-white text-center text-[13px] font-medium">
              <div className="py-2.5 px-2">Direct subordinates</div>
              <div className="py-2.5 px-2">Team subordinates</div>
            </div>

            <div className="grid grid-cols-2 divide-x divide-white/10 text-center py-3.5">
              {[0, 1].map((idx) => (
                <div key={idx} className="px-2.5 space-y-3">
                  <div>
                    <div className="text-[15px] font-bold text-white font-mono-num">0</div>
                    <div className="text-[11px] text-[#DCE4FF] mt-0.5">Number of register</div>
                  </div>
                  <div>
                    <div className="text-[15px] font-bold text-[#10B981] font-mono-num">0</div>
                    <div className="text-[11px] text-[#DCE4FF] mt-0.5">Deposit number</div>
                  </div>
                  <div>
                    <div className="text-[15px] font-bold text-[#F59E0B] font-mono-num">0</div>
                    <div className="text-[11px] text-[#DCE4FF] mt-0.5">Deposit amount</div>
                  </div>
                  <div>
                    <div className="text-[15px] font-bold text-white font-mono-num">0</div>
                    <div className="text-[11px] text-[#DCE4FF] mt-0.5 leading-snug">
                      Number of people making first deposit
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Full-Width Red-to-Blue Gradient INVITATION LINK CTA */}
          <button
            type="button"
            onClick={() => setActiveSheet('invite')}
            className="w-full py-3 rounded-full l7-cta-gradient text-white text-[15px] font-extrabold tracking-wide shadow-md active:scale-[0.99] transition-transform cursor-pointer"
          >
            INVITATION LINK
          </button>

          {/* 4 Deep Navy Menu Cards */}
          <div className="space-y-2.5">
            {/* Row 1: Copy invitation code */}
            <button
              type="button"
              onClick={() => handleCopy(inviteCode, 'Invitation code')}
              className="w-full rounded-xl bg-[#0C1338] border border-[#1D2C73] px-4 py-3 flex items-center justify-between hover:bg-[#131E54] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <img
                  src="/assets/icons/promo_invite_code.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="w-8 h-8 rounded-lg object-cover ring-1 ring-amber-400/45 shrink-0"
                />
                <span className="text-[13.5px] font-medium text-white">Copy invitation code</span>
              </div>
              <div className="flex items-center gap-2 text-[13px] font-mono-num text-[#DCE4FF]">
                <span>{inviteCode}</span>
                <Copy className="w-4 h-4 text-[#38BDF8]" />
              </div>
            </button>

            {/* Row 2: Subordinate data */}
            <button
              type="button"
              onClick={() => setActiveSheet('subordinate')}
              className="w-full rounded-xl bg-[#0C1338] border border-[#1D2C73] px-4 py-3 flex items-center justify-between hover:bg-[#131E54] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <img
                  src="/assets/icons/promo_subordinate.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="w-8 h-8 rounded-lg object-cover ring-1 ring-sky-400/45 shrink-0"
                />
                <span className="text-[13.5px] font-medium text-white">Subordinate data</span>
              </div>
              <ChevronRight className="w-4 h-4 text-white" />
            </button>

            {/* Row 3: Subordinate data (Partner / Team subordinates) */}
            <button
              type="button"
              onClick={() => setActiveSheet('partner')}
              className="w-full rounded-xl bg-[#0C1338] border border-[#1D2C73] px-4 py-3 flex items-center justify-between hover:bg-[#131E54] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <img
                  src="/assets/icons/promo_subordinate.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="w-8 h-8 rounded-lg object-cover ring-1 ring-emerald-400/45 shrink-0"
                />
                <span className="text-[13.5px] font-medium text-white">Subordinate data</span>
              </div>
              <ChevronRight className="w-4 h-4 text-white" />
            </button>

            {/* Row 4: Commission detail */}
            <button
              type="button"
              onClick={() => setActiveSheet('commission')}
              className="w-full rounded-xl bg-[#0C1338] border border-[#1D2C73] px-4 py-3 flex items-center justify-between hover:bg-[#131E54] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <img
                  src="/assets/icons/promo_commission.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="w-8 h-8 rounded-lg object-cover ring-1 ring-purple-400/45 shrink-0"
                />
                <span className="text-[13.5px] font-medium text-white">Commission detail</span>
              </div>
              <ChevronRight className="w-4 h-4 text-white" />
            </button>
          </div>
        </div>
      </div>

      {/* Invite Modal */}
      <ModalSheet
        open={activeSheet === 'invite'}
        onClose={() => setActiveSheet(null)}
        title="Invitation Link (Demo)"
      >
        <div className="space-y-3 text-center">
          <div className="rounded-xl bg-[#080D29] p-3 text-xs font-mono-num text-slate-200 break-all border border-[#1D2C73]">
            {inviteUrl}
          </div>
          <button
            type="button"
            onClick={() => handleCopy(inviteUrl, 'Invitation link')}
            className="w-full py-2.5 rounded-full l7-cta-gradient text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            Copy &amp; Share Link
          </button>
        </div>
      </ModalSheet>

      {/* Partner Rewards Modal */}
      <ModalSheet
        open={activeSheet === 'partner'}
        onClose={() => setActiveSheet(null)}
        title="Partner & Subordinate Rewards (Demo)"
      >
        <div className="space-y-2.5 text-xs">
          {[
            { tier: '1st Deposit ≥ ৳500', reward: '৳55' },
            { tier: '1st Deposit ≥ ৳1,000', reward: '৳115' },
            { tier: '1st Deposit ≥ ৳5,000', reward: '৳555' },
          ].map((item) => (
            <div
              key={item.tier}
              className="flex items-center justify-between rounded-xl bg-[#131E54] border border-[#1D2C73] p-3"
            >
              <span className="font-semibold text-slate-200">{item.tier}</span>
              <span className="font-extrabold text-[#38BDF8] font-mono-num">{item.reward}</span>
            </div>
          ))}
        </div>
      </ModalSheet>

      {/* Subordinate Data Modal */}
      <ModalSheet
        open={activeSheet === 'subordinate'}
        onClose={() => setActiveSheet(null)}
        title="Subordinate Data (Demo)"
      >
        <div className="text-center py-6 space-y-2">
          <Users className="w-10 h-10 text-slate-400 mx-auto" />
          <div className="text-sm font-bold text-white">No subordinate records yet</div>
          <p className="text-xs text-slate-300">
            Share your demo code ({inviteCode}) to test invitation tracking.
          </p>
        </div>
      </ModalSheet>

      {/* Commission Detail Modal */}
      <ModalSheet
        open={activeSheet === 'commission'}
        onClose={() => setActiveSheet(null)}
        title="Commission Detail (Demo)"
      >
        <div className="space-y-2 text-xs text-slate-300">
          <div className="flex justify-between py-2 border-b border-white/10">
            <span>Tier 1 Direct Rebate</span>
            <span className="font-bold text-white">0.60%</span>
          </div>
          <div className="flex justify-between py-2 border-b border-white/10">
            <span>Tier 2 Team Rebate</span>
            <span className="font-bold text-white">0.18%</span>
          </div>
          <div className="flex justify-between py-2">
            <span>Settlement Schedule</span>
            <span className="font-bold text-[#38BDF8]">Daily 01:00 AM</span>
          </div>
        </div>
      </ModalSheet>
    </AppShell>
  );
};
