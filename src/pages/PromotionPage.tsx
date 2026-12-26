import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  ChevronRight,
  Clock,
  Copy,
  Filter,
  RefreshCw,
  Search,
  Share2,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { ModalSheet } from '../components/ModalSheet';
import { usePlatform } from '../context/PlatformContext';
import { apiRequest } from '../services/apiClient';
import { toDhakaDateKey, type PromotionSummaryPayload, type SubordinateStatsBucket } from '../../rebateEngine';
import type { DemoUser } from '../types/platform';

function formatCountdown(targetIso: string | undefined, nowMs: number): string {
  if (!targetIso) return '12:00:00';
  const target = Date.parse(targetIso);
  if (!Number.isFinite(target)) return '12:00:00';
  const diff = Math.max(0, target - nowMs);
  const hrs = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}

function shortDate(ts: string | null | undefined): string {
  if (!ts) return '—';
  return String(ts).slice(0, 16).replace('T', ' ');
}

function emptyBucket(): SubordinateStatsBucket {
  return { registers: 0, depositCount: 0, depositAmount: 0, firstDepositCount: 0 };
}

export const PromotionPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, siteSettings, refreshBalance, showToast } = usePlatform();
  const inviteCode = user?.inviteCode || siteSettings.defaultInviteCode || '97971872597';
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://lottery7.site';
  const inviteUrl = `${origin}/#/auth?tab=register&invite=${encodeURIComponent(inviteCode)}`;

  const [activeSheet, setActiveSheet] = useState<
    null | 'invite' | 'subordinate' | 'commission'
  >(null);
  const [subTab, setSubTab] = useState<'daily' | 'members'>('daily');
  const [summary, setSummary] = useState<PromotionSummaryPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Subordinate Data filters
  const [subSearch, setSubSearch] = useState('');
  const [subLevel, setSubLevel] = useState<'All' | number>('All');
  const [selectedDate, setSelectedDate] = useState<string>(''); // YYYY-MM-DD or '' for all

  const fetchSummary = useCallback(
    async (silent = false) => {
      if (!user) return;
      if (!silent) setLoading(true);
      try {
        const res = await apiRequest<{
          summary?: PromotionSummaryPayload;
          user?: DemoUser;
          settledNow?: boolean;
        }>('/api/promotion/summary');
        if (res.ok && res.summary) {
          setSummary(res.summary);
          if (res.settledNow) {
            refreshBalance();
            showToast('12-hour referral commission credited to your balance!', 'success');
          }
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [refreshBalance, showToast, user]
  );

  useEffect(() => {
    void fetchSummary(false);
    // Live poll every 45s (visible tabs only) + immediate sync whenever SSE l7:user-sync or tab focus fires
    const pollId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchSummary(true);
      }
    }, 45_000);
    const onLiveSync = () => void fetchSummary(true);
    const onFocus = () => void fetchSummary(true);
    window.addEventListener('l7:user-sync', onLiveSync);
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(pollId);
      window.removeEventListener('l7:user-sync', onLiveSync);
      window.removeEventListener('focus', onFocus);
    };
  }, [fetchSummary]);

  // Countdown tick every 1s for next 12h auto settlement
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const filteredSubs = useMemo(() => {
    const list = summary?.subordinates || [];
    const q = subSearch.trim().toLowerCase();

    return list.filter((s) => {
      if (subLevel !== 'All' && s.level !== subLevel) return false;
      if (
        q &&
        !s.id.toLowerCase().includes(q) &&
        !s.username.toLowerCase().includes(q) &&
        !s.maskedPhone.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (selectedDate) {
        const joinedMatch = toDhakaDateKey(s.joinedAt) === selectedDate;
        const depositMatch = s.deposits.some((d) => toDhakaDateKey(d.timestamp) === selectedDate);
        if (!joinedMatch && !depositMatch) return false;
      }
      return true;
    });
  }, [summary, subLevel, subSearch, selectedDate]);

  const filteredDaily = useMemo(() => {
    const records = summary?.dailyRecords || [];
    if (!selectedDate) return records;
    return records.filter((r) => r.date === selectedDate);
  }, [summary, selectedDate]);

  const filteredTotals = useMemo(() => {
    return filteredSubs.reduce(
      (acc, s) => {
        acc.depositCount += s.depositCount;
        acc.depositAmount += s.totalDeposit;
        acc.betAmount += s.totalBet;
        acc.commission += s.commissionTotal;
        if (s.totalBet > 0) acc.bettors += 1;
        return acc;
      },
      { depositCount: 0, depositAmount: 0, betAmount: 0, commission: 0, bettors: 0 }
    );
  }, [filteredSubs]);

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    showToast(`${label} copied: ${text}`, 'success');
  };

  // Main Agency card displays TODAY's live stats (Direct = L1, Team = L2–L6)
  const todayDirect = summary?.todayDirect || emptyBucket();
  const todayTeam = summary?.todayTeam || emptyBucket();
  const allDirect = summary?.direct || emptyBucket();
  const allTeam = summary?.team || emptyBucket();
  const totalTeamUsers = allDirect.registers + allTeam.registers;
  const countdownText = formatCountdown(summary?.nextSettlementAt, nowMs);

  return (
    <AppShell>
      <div className="pb-8 bg-[#F3F6FB]">
        {/* Agency Header with circled top-right filter/subordinate icon */}
        <header className="sticky top-0 z-30 coral-gradient text-white border-b-2 border-[#E60012]">
          <div className="h-[50px] px-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => void fetchSummary(false)}
              aria-label="Refresh promotion data"
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 text-white ${loading ? 'animate-spin' : ''}`} />
            </button>
            <h1 className="text-[17px] font-bold tracking-wide text-white">Agency</h1>
            <button
              type="button"
              onClick={() => {
                setSubTab('daily');
                setActiveSheet('subordinate');
                void fetchSummary(true);
              }}
              aria-label="Daily & Subordinate filter"
              title="Today & Previous Date Records"
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
            >
              <Filter className="w-4 h-4 text-white" />
            </button>
          </div>
        </header>

        {/* Hero Banner in Website Navy/Crimson Wave Theme */}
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
            <div className="text-[30px] font-extrabold font-mono-num leading-none">
              ৳{(summary?.yesterdayCommission ?? 0).toFixed(2)}
            </div>
            <div>
              <span className="inline-block rounded-full bg-white px-5 py-1 text-[12.5px] font-bold text-[#061852] shadow-sm">
                Yesterday&apos;s total commission
              </span>
            </div>
            <p className="text-[12px] font-medium text-white/95">
              Today&apos;s commission:{' '}
              <span className="font-mono-num font-bold text-[#FFD13B]">
                ৳{(summary?.todayCommission ?? 0).toFixed(4)}
              </span>{' '}
              · Level <span className="font-extrabold text-[#FFD13B]">{summary?.rebateLabel || 'L0'}</span>
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-0.5 text-[11px] font-mono-num text-white/95">
              <Clock className="w-3 h-3 text-[#FFD13B]" />
              <span>
                Pending: ৳{(summary?.pendingCommission ?? 0).toFixed(4)} · Auto credit in {countdownText}
              </span>
            </div>
          </div>
        </div>

        <div className="relative z-10 px-3 -mt-16 space-y-3.5">
          {/* TODAY's Direct vs Team Subordinates Card (matching screenshot layout) */}
          <div className="rounded-2xl bg-white overflow-hidden shadow-md border border-slate-200">
            <div className="grid grid-cols-2 bg-[#061852] text-white text-center text-[13px] font-semibold">
              <div className="py-2.5 px-2">Direct subordinates</div>
              <div className="py-2.5 px-2 border-l border-white/15">Team subordinates</div>
            </div>

            <div className="flex items-center justify-between px-3 py-1.5 bg-[#F3F6FB] border-b border-slate-200 text-[11px]">
              <span className="font-bold text-[#061852]">
                Today&apos;s Live Record {summary?.todayKey ? `(${summary.todayKey})` : ''}
              </span>
              <span className="text-[#059669] font-semibold">Updates every 12h &amp; live</span>
            </div>

            <div className="grid grid-cols-2 divide-x divide-slate-200 text-center py-3.5">
              {[todayDirect, todayTeam].map((col, idx) => (
                <div key={idx} className="px-2.5 space-y-3">
                  <div>
                    <div className="text-[16px] font-bold text-[#061852] font-mono-num">
                      {col.registers}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Number of register</div>
                  </div>
                  <div>
                    <div className="text-[16px] font-bold text-[#059669] font-mono-num">
                      {col.depositCount}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Deposit number</div>
                  </div>
                  <div>
                    <div className="text-[16px] font-bold text-[#E60012] font-mono-num">
                      ৳{col.depositAmount.toFixed(0)}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Deposit amount</div>
                  </div>
                  <div>
                    <div className="text-[16px] font-bold text-[#061852] font-mono-num">
                      {col.firstDepositCount}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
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

          {/* 4 Menu Cards */}
          <div className="space-y-2.5">
            {/* Row 1: Copy invitation code */}
            <button
              type="button"
              onClick={() => handleCopy(inviteCode, 'Invitation code')}
              className="w-full rounded-xl bg-white border border-slate-200 shadow-sm px-4 py-3 flex items-center justify-between hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <img
                  src="/assets/icons/promo_invite_code.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="w-8 h-8 rounded-lg object-cover ring-1 ring-[#061852]/20 shrink-0"
                />
                <span className="text-[13.5px] font-semibold text-[#061852]">Copy invitation code</span>
              </div>
              <div className="flex items-center gap-2 text-[13px] font-mono-num text-[#0B1F5C]">
                <span>{inviteCode}</span>
                <Copy className="w-4 h-4 text-[#E60012]" />
              </div>
            </button>

            {/* Row 2: Subordinate data (Daily + All-Time Member History) */}
            <button
              type="button"
              onClick={() => {
                setSubTab('daily');
                setActiveSheet('subordinate');
                void fetchSummary(true);
              }}
              className="w-full rounded-xl bg-white border border-slate-200 shadow-sm px-4 py-3 flex items-center justify-between hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <img
                  src="/assets/icons/promo_subordinate.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="w-8 h-8 rounded-lg object-cover ring-1 ring-[#061852]/20 shrink-0"
                />
                <span className="text-[13.5px] font-semibold text-[#061852]">Subordinate data</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-[#061852] bg-[#F3F6FB] border border-slate-200 px-2 py-0.5 rounded-full font-mono-num">
                  {totalTeamUsers} Total
                </span>
                <ChevronRight className="w-4 h-4 text-[#E60012]" />
              </div>
            </button>

            {/* Row 3: Commission detail */}
            <button
              type="button"
              onClick={() => {
                setActiveSheet('commission');
                void fetchSummary(true);
              }}
              className="w-full rounded-xl bg-white border border-slate-200 shadow-sm px-4 py-3 flex items-center justify-between hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <img
                  src="/assets/icons/promo_commission.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="w-8 h-8 rounded-lg object-cover ring-1 ring-[#E60012]/25 shrink-0"
                />
                <span className="text-[13.5px] font-semibold text-[#061852]">Commission detail</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-[#059669] font-mono-num">
                  ৳{(summary?.totalCommission ?? 0).toFixed(2)}
                </span>
                <ChevronRight className="w-4 h-4 text-[#E60012]" />
              </div>
            </button>

            {/* Row 4: Rebate ratio (L0-L6) */}
            <button
              type="button"
              onClick={() => navigate('/rebate-ratio')}
              className="w-full rounded-xl bg-white border border-slate-200 shadow-sm px-4 py-3 flex items-center justify-between hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <img
                  src="/assets/icons/rebate_gold_icon.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="w-8 h-8 rounded-lg object-contain bg-[#F3F6FB] border border-slate-200 p-1 shrink-0"
                />
                <span className="text-[13.5px] font-semibold text-[#061852]">Rebate ratio</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-white bg-[#061852] px-2 py-0.5 rounded-full">
                  {summary?.rebateLabel || 'L0'} · 6 Levels
                </span>
                <ChevronRight className="w-4 h-4 text-[#E60012]" />
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Invite Modal */}
      <ModalSheet
        open={activeSheet === 'invite'}
        onClose={() => setActiveSheet(null)}
        title="Invitation Link"
        tone="light"
      >
        <div className="space-y-3 text-center">
          <div className="rounded-xl bg-[#F3F6FB] p-3 text-xs font-mono-num text-[#061852] break-all border border-slate-200">
            {inviteUrl}
          </div>
          <p className="text-[11.5px] text-slate-600">
            কেউ এই লিংক থেকে রেজিস্ট্রেশন বা ডিপোজিট করলে সাথে সাথে Agency পেজে আজকের হিসাবে যোগ হবে এবং ৬ লেভেল পর্যন্ত কমিশন প্রতি ১২ ঘন্টায় অটো ব্যালেন্সে যোগ হবে।
          </p>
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

      {/* Subordinate Data Modal: Daily Records (Today + Past Dates) & Member List */}
      <ModalSheet
        open={activeSheet === 'subordinate'}
        onClose={() => setActiveSheet(null)}
        title="Subordinate Data"
        tone="light"
      >
        <div className="space-y-3 text-xs">
          {/* Switch Tabs */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F3F6FB] p-1 border border-slate-200">
            <button
              type="button"
              onClick={() => setSubTab('daily')}
              className={`py-2 rounded-lg text-[12px] font-bold transition-colors cursor-pointer ${
                subTab === 'daily'
                  ? 'l7-cta-gradient text-white shadow-sm'
                  : 'text-[#061852] hover:bg-white'
              }`}
            >
              Daily Records
            </button>
            <button
              type="button"
              onClick={() => setSubTab('members')}
              className={`py-2 rounded-lg text-[12px] font-bold transition-colors cursor-pointer ${
                subTab === 'members'
                  ? 'l7-cta-gradient text-white shadow-sm'
                  : 'text-[#061852] hover:bg-white'
              }`}
            >
              Members ({summary?.subordinates?.length ?? 0})
            </button>
          </div>

          {/* Date Picker Filter */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Calendar className="w-3.5 h-3.5 text-[#E60012] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full rounded-lg bg-white border border-slate-200 pl-8 pr-2.5 py-2 text-xs text-[#061852] focus:outline-none focus:border-[#061852]"
              />
            </div>
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate('')}
                className="px-3 py-2 rounded-lg bg-[#061852] text-white text-[11px] font-bold cursor-pointer"
              >
                All Dates
              </button>
            )}
          </div>

          {subTab === 'daily' ? (
            <div className="max-h-[54vh] overflow-y-auto space-y-3 pr-0.5">
              {/* All-Time Accumulated Summary */}
              <div className="rounded-xl bg-[#061852] text-white p-3 space-y-1.5">
                <div className="text-[11px] font-semibold text-white/80">
                  Saved All-Time Total (All Previous Commissions &amp; Rebates)
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div>
                    <div className="text-[13px] font-extrabold font-mono-num text-[#FFD13B]">
                      ৳{(allDirect.depositAmount + allTeam.depositAmount).toFixed(0)}
                    </div>
                    <div className="text-[9.5px] text-white/75">Deposits</div>
                  </div>
                  <div>
                    <div className="text-[13px] font-extrabold font-mono-num text-emerald-300">
                      ৳{(summary?.totalTeamBet ?? 0).toFixed(0)}
                    </div>
                    <div className="text-[9.5px] text-white/75">Total Bet</div>
                  </div>
                  <div>
                    <div className="text-[13px] font-extrabold font-mono-num text-white">
                      ৳{(summary?.totalCommission ?? 0).toFixed(2)}
                    </div>
                    <div className="text-[9.5px] text-white/75">Commission</div>
                  </div>
                </div>
              </div>

              {filteredDaily.length === 0 ? (
                <div className="text-center py-6 text-slate-500">
                  No daily record found for this date.
                </div>
              ) : (
                filteredDaily.map((day) => {
                  const isToday = day.date === summary?.todayKey;
                  return (
                    <div
                      key={day.date}
                      className="rounded-xl bg-white border border-slate-200 overflow-hidden shadow-xs"
                    >
                      <div className="bg-[#061852] text-white px-3 py-2 flex items-center justify-between text-[11.5px] font-bold">
                        <span className="font-mono-num">
                          {day.date} {isToday ? '· Today' : ''}
                        </span>
                        <span className="text-[#FFD13B] font-mono-num">
                          Comm: ৳{day.commissionEarned.toFixed(4)}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 bg-[#F3F6FB] border-b border-slate-200 text-center text-[10.5px] font-bold text-[#061852]">
                        <div className="py-1.5">Direct (L1)</div>
                        <div className="py-1.5 border-l border-slate-200">Team (L2–L6)</div>
                      </div>
                      <div className="grid grid-cols-2 divide-x divide-slate-200 text-center py-2.5 text-[11px]">
                        {[day.direct, day.team].map((b, i) => (
                          <div key={i} className="px-2 space-y-1.5">
                            <div>
                              <span className="font-mono-num font-bold text-[#061852]">{b.registers}</span>
                              <div className="text-[10px] text-slate-500">Register</div>
                            </div>
                            <div>
                              <span className="font-mono-num font-bold text-[#059669]">{b.depositCount}</span>
                              <div className="text-[10px] text-slate-500">Deposit number</div>
                            </div>
                            <div>
                              <span className="font-mono-num font-bold text-[#E60012]">
                                ৳{b.depositAmount.toFixed(0)}
                              </span>
                              <div className="text-[10px] text-slate-500">Deposit amount</div>
                            </div>
                            <div>
                              <span className="font-mono-num font-bold text-[#061852]">
                                {b.firstDepositCount}
                              </span>
                              <div className="text-[10px] text-slate-500">First deposit</div>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="px-3 py-1.5 bg-[#F3F6FB] border-t border-slate-200 flex items-center justify-between text-[10.5px] text-slate-600">
                        <span>Total Betting</span>
                        <span className="font-mono-num font-bold text-[#061852]">
                          ৳{day.totalBet.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {/* Search & Level Filter */}
              <div className="grid grid-cols-2 gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={subSearch}
                    onChange={(e) => setSubSearch(e.target.value)}
                    placeholder="Search UID..."
                    className="w-full rounded-lg bg-[#F3F6FB] border border-slate-200 pl-7 pr-2 py-2 text-xs text-[#061852] focus:outline-none"
                  />
                </div>
                <select
                  value={subLevel === 'All' ? 'All' : String(subLevel)}
                  onChange={(e) =>
                    setSubLevel(e.target.value === 'All' ? 'All' : Number(e.target.value))
                  }
                  className="rounded-lg bg-white border border-slate-200 px-2.5 py-2 text-xs font-medium text-[#061852] focus:outline-none"
                >
                  <option value="All">All Levels (1–6)</option>
                  {[1, 2, 3, 4, 5, 6].map((l) => (
                    <option key={l} value={String(l)}>
                      Level {l} ({summary?.rateLabels?.[l - 1] || ''})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#061852] text-white p-2.5 text-center">
                <div>
                  <div className="text-[12.5px] font-extrabold font-mono-num text-[#FFD13B]">
                    ৳{filteredTotals.depositAmount.toFixed(0)}
                  </div>
                  <div className="text-[9.5px] text-white/75">Deposits ({filteredTotals.depositCount})</div>
                </div>
                <div>
                  <div className="text-[12.5px] font-extrabold font-mono-num text-emerald-300">
                    ৳{filteredTotals.betAmount.toFixed(0)}
                  </div>
                  <div className="text-[9.5px] text-white/75">Bets ({filteredTotals.bettors})</div>
                </div>
                <div>
                  <div className="text-[12.5px] font-extrabold font-mono-num text-white">
                    ৳{filteredTotals.commission.toFixed(4)}
                  </div>
                  <div className="text-[9.5px] text-white/75">Commission</div>
                </div>
              </div>

              <div className="max-h-[42vh] overflow-y-auto space-y-2.5 pr-0.5">
                {filteredSubs.length === 0 ? (
                  <div className="text-center py-6 space-y-2">
                    <Users className="w-9 h-9 text-slate-400 mx-auto" />
                    <div className="text-sm font-bold text-[#061852]">No subordinate records found</div>
                  </div>
                ) : (
                  filteredSubs.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-xl bg-[#F3F6FB] border border-slate-200 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200">
                        <div className="min-w-0">
                          <div className="font-bold text-[#061852] truncate">
                            UID: {s.id} · {s.username}
                          </div>
                          <div className="text-[10.5px] text-slate-500 font-mono-num">
                            {s.maskedPhone} · Joined {shortDate(s.joinedAt)}
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#061852] text-white px-2.5 py-0.5 text-[10.5px] font-extrabold">
                          Level {s.level}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Today Deposit</span>
                          <span className="font-mono-num font-bold text-[#059669]">
                            ৳{s.todayDeposit.toFixed(2)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Total Deposit</span>
                          <span className="font-mono-num font-bold text-[#061852]">
                            ৳{s.totalDeposit.toFixed(2)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Today Bet</span>
                          <span className="font-mono-num font-bold text-[#061852]">
                            ৳{s.todayBet.toFixed(2)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Total Bet</span>
                          <span className="font-mono-num font-bold text-[#061852]">
                            ৳{s.totalBet.toFixed(2)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Commission ({s.rateLabel})</span>
                          <span className="font-mono-num font-extrabold text-[#E60012]">
                            ৳{s.commissionTotal.toFixed(4)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Pending (12h)</span>
                          <span className="font-mono-num font-bold text-amber-700">
                            ৳{s.commissionPending.toFixed(4)}
                          </span>
                        </div>
                      </div>

                      <div className="pt-1.5 border-t border-slate-200/80 text-[10.5px] text-slate-600">
                        {s.deposits.length > 0 ? (
                          <div className="space-y-0.5">
                            <div className="font-semibold text-[#061852]">
                              Deposit Dates ({s.depositCount}):
                            </div>
                            {s.deposits.slice(0, 4).map((d) => (
                              <div key={d.id} className="flex justify-between font-mono-num">
                                <span>{shortDate(d.timestamp)}</span>
                                <span className="font-bold text-[#059669]">
                                  +৳{d.amount.toFixed(2)}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span>No deposit yet</span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </ModalSheet>

      {/* 6-Level Commission Detail Modal */}
      <ModalSheet
        open={activeSheet === 'commission'}
        onClose={() => setActiveSheet(null)}
        title={`Commission Detail (${summary?.rebateLabel || 'L0'})`}
        tone="light"
      >
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5">
              <div className="text-[10.5px] text-emerald-700">Total Settled</div>
              <div className="text-[15px] font-extrabold font-mono-num text-emerald-800">
                ৳{(summary?.settledCommission ?? 0).toFixed(2)}
              </div>
            </div>
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5">
              <div className="text-[10.5px] text-[#E60012]">Pending (Next 12h)</div>
              <div className="text-[15px] font-extrabold font-mono-num text-[#E60012]">
                ৳{(summary?.pendingCommission ?? 0).toFixed(4)}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#F3F6FB] border border-slate-200 overflow-hidden">
            <div className="grid grid-cols-4 bg-[#061852] text-white px-2.5 py-2 text-[10.5px] font-bold">
              <span>Level</span>
              <span className="text-center">Users</span>
              <span className="text-center">Rate</span>
              <span className="text-right">Commission</span>
            </div>
            <div className="divide-y divide-slate-200">
              {(summary?.levelBreakdown || []).map((lb) => (
                <div
                  key={lb.level}
                  className="grid grid-cols-4 px-2.5 py-2 text-[11.5px] items-center"
                >
                  <span className="font-bold text-[#061852]">Level {lb.level}</span>
                  <span className="text-center font-mono-num text-slate-600">{lb.count}</span>
                  <span className="text-center font-mono-num text-[#E60012] font-semibold">
                    {lb.rateLabel}
                  </span>
                  <span className="text-right font-mono-num font-bold text-[#059669]">
                    ৳{lb.commissionTotal.toFixed(4)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg bg-[#F3F6FB] border border-slate-200 px-3 py-2 text-[11.5px] text-[#061852]">
            <span>Next 12h auto-credit</span>
            <span className="font-mono-num font-bold text-[#E60012]">{countdownText}</span>
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveSheet(null);
              navigate('/rebate-ratio');
            }}
            className="w-full py-2.5 rounded-full l7-cta-gradient text-white font-bold cursor-pointer"
          >
            View Full Rebate Ratio (L0–L6)
          </button>

          {(summary?.settlementHistory || []).length > 0 && (
            <div className="space-y-1.5 pt-1">
              <div className="text-[11px] font-bold text-[#061852]">Recent 12h Auto Payouts</div>
              <div className="max-h-32 overflow-y-auto space-y-1.5">
                {summary!.settlementHistory.slice(0, 10).map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between rounded-lg bg-white border border-slate-200 px-3 py-2 text-[11px]"
                  >
                    <span className="font-mono-num text-slate-500">{h.periodLabel}</span>
                    <span className="font-mono-num font-bold text-[#059669]">
                      +৳{Number(h.amount).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </ModalSheet>
    </AppShell>
  );
};
