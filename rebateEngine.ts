// Shared 6-Level Agency Rebate & 12-Hour Auto-Commission Engine
// Single source of truth for server.ts (Express), worker.ts (Cloudflare), and React UI.

export const COMMISSION_SETTLEMENT_INTERVAL_MS = 12 * 60 * 60 * 1000; // 12 hours

export interface RebateTierConfig {
  level: number; // 0..6
  label: string; // 'L0'..'L6'
  minTeamMembers: number;
  minTeamBet: number;
  minTeamDeposit: number;
  rates: [number, number, number, number, number, number]; // Levels 1..6 (%)
  rateLabels: [string, string, string, string, string, string];
}

// Exact percentages from user's Rebate Ratio screenshots (L0 to L6, 6 lower levels each)
export const REBATE_TIERS: RebateTierConfig[] = [
  {
    level: 0,
    label: 'L0',
    minTeamMembers: 0,
    minTeamBet: 0,
    minTeamDeposit: 0,
    rates: [0.6, 0.18, 0.054, 0.0162, 0.00486, 0.001458],
    rateLabels: ['0.6%', '0.18%', '0.054%', '0.0162%', '0.00486%', '0.001458%'],
  },
  {
    level: 1,
    label: 'L1',
    minTeamMembers: 5,
    minTeamBet: 100000,
    minTeamDeposit: 20000,
    rates: [0.7, 0.245, 0.08575, 0.030012, 0.010504, 0.003677],
    rateLabels: ['0.7%', '0.245%', '0.08575%', '0.030012%', '0.010504%', '0.003677%'],
  },
  {
    level: 2,
    label: 'L2',
    minTeamMembers: 10,
    minTeamBet: 500000,
    minTeamDeposit: 100000,
    rates: [0.75, 0.28125, 0.105469, 0.039551, 0.014832, 0.005562],
    rateLabels: ['0.75%', '0.28125%', '0.105469%', '0.039551%', '0.014832%', '0.005562%'],
  },
  {
    level: 3,
    label: 'L3',
    minTeamMembers: 15,
    minTeamBet: 1500000,
    minTeamDeposit: 300000,
    rates: [0.8, 0.32, 0.128, 0.0512, 0.02048, 0.008192],
    rateLabels: ['0.8%', '0.32%', '0.128%', '0.0512%', '0.02048%', '0.008192%'],
  },
  {
    level: 4,
    label: 'L4',
    minTeamMembers: 20,
    minTeamBet: 3000000,
    minTeamDeposit: 600000,
    rates: [0.85, 0.36125, 0.153531, 0.065251, 0.027732, 0.011786],
    rateLabels: ['0.85%', '0.36125%', '0.153531%', '0.065251%', '0.027732%', '0.011786%'],
  },
  {
    level: 5,
    label: 'L5',
    minTeamMembers: 25,
    minTeamBet: 5000000,
    minTeamDeposit: 1000000,
    rates: [0.9, 0.405, 0.18225, 0.082013, 0.036906, 0.016608],
    rateLabels: ['0.9%', '0.405%', '0.18225%', '0.082013%', '0.036906%', '0.016608%'],
  },
  {
    level: 6,
    label: 'L6',
    minTeamMembers: 30,
    minTeamBet: 10000000,
    minTeamDeposit: 2000000,
    rates: [1.0, 0.5, 0.25, 0.125, 0.0625, 0.03125],
    rateLabels: ['1%', '0.5%', '0.25%', '0.125%', '0.0625%', '0.03125%'],
  },
];

export interface AgencySettlementItem {
  id: string;
  amount: number;
  settledAt: string;
  periodLabel: string;
  levelBreakdown: Record<string, number>;
}

export interface AgencyCommissionLedgerEntry {
  totalSettledCommission: number;
  settledBySubordinate: Record<string, number>;
  lastSettledAt: number;
  history: AgencySettlementItem[];
}

export interface AgencyCommissionState {
  lastRunAt: number;
  entries: Record<string, AgencyCommissionLedgerEntry>;
}

export interface NormalizedUser {
  id: string;
  username: string;
  phone: string;
  inviteCode: string;
  referredBy: string | null;
  totalDeposit: number;
  hasDeposited: boolean;
  createdAt: string;
}

export interface NormalizedTx {
  id: string;
  userId: string;
  type: string;
  method: string;
  amount: number;
  receivedAmount?: number;
  status: string;
  timestamp: string;
}

export interface NormalizedBet {
  id: string;
  userId: string;
  amount: number;
  timestamp: string;
}

export interface SubordinateDepositEntry {
  id: string;
  amount: number;
  method: string;
  timestamp: string;
}

export interface SubordinateStatsBucket {
  registers: number;
  depositCount: number;
  depositAmount: number;
  firstDepositCount: number;
}

export interface DailyAgencyRecord {
  date: string; // YYYY-MM-DD (Asia/Dhaka)
  direct: SubordinateStatsBucket; // Level 1
  team: SubordinateStatsBucket; // Levels 2..6
  totalBet: number;
  commissionEarned: number;
}

export interface SubordinateRow {
  id: string;
  username: string;
  maskedPhone: string;
  level: number; // 1..6
  joinedAt: string;
  totalDeposit: number;
  depositCount: number;
  todayDeposit: number;
  todayDepositCount: number;
  firstDepositDate: string | null;
  lastDepositDate: string | null;
  deposits: SubordinateDepositEntry[];
  totalBet: number;
  todayBet: number;
  betCount: number;
  ratePercent: number;
  rateLabel: string;
  commissionTotal: number;
  todayCommission: number;
  commissionSettled: number;
  commissionPending: number;
}

export interface PromotionLevelStat {
  level: number; // 1..6
  count: number;
  depositCount: number;
  depositAmount: number;
  firstDepositCount: number;
  betAmount: number;
  ratePercent: number;
  rateLabel: string;
  commissionTotal: number;
  commissionSettled: number;
  commissionPending: number;
}

export interface PromotionSummaryPayload {
  rebateLevel: number;
  rebateLabel: string;
  rates: [number, number, number, number, number, number];
  rateLabels: [string, string, string, string, string, string];
  todayKey: string;
  todayDirect: SubordinateStatsBucket;
  todayTeam: SubordinateStatsBucket;
  todayCommission: number;
  direct: SubordinateStatsBucket;
  team: SubordinateStatsBucket;
  totalTeamBet: number;
  totalCommission: number;
  settledCommission: number;
  pendingCommission: number;
  yesterdayCommission: number;
  lastSettledAt: string | null;
  nextSettlementAt: string;
  intervalHours: number;
  levelBreakdown: PromotionLevelStat[];
  subordinates: SubordinateRow[];
  dailyRecords: DailyAgencyRecord[];
  settlementHistory: AgencySettlementItem[];
}

export function resolveRebateTier(
  teamMembers: number,
  teamBet: number,
  teamDeposit: number
): RebateTierConfig {
  let matched = REBATE_TIERS[0];
  for (const tier of REBATE_TIERS) {
    if (
      teamMembers >= tier.minTeamMembers &&
      teamBet >= tier.minTeamBet &&
      teamDeposit >= tier.minTeamDeposit
    ) {
      matched = tier;
    }
  }
  return matched;
}

export function maskPhoneNumber(phone: string): string {
  const clean = String(phone || '').replace(/\s+/g, '');
  if (clean.length < 7) return clean;
  return `${clean.slice(0, 3)}****${clean.slice(-3)}`;
}

function round4(n: number): number {
  return Math.floor(Math.max(0, n) * 10000 + 1e-9) / 10000;
}

function round2(n: number): number {
  return Math.round(Math.max(0, n) * 100) / 100;
}

function normalizeCode(v: string | null | undefined): string {
  return String(v || '').trim().toUpperCase();
}

function parseTimestampMs(input: string | number | null | undefined): number {
  if (input === null || input === undefined || input === '') return NaN;
  if (typeof input === 'number') return input;
  const raw = String(input).trim();
  let isoLike = raw.includes('T') ? raw : raw.replace(' ', 'T');
  // Naive timestamps from formatNowTs() (no Z or ±HH:MM) are UTC; append Z so BD browsers don't double-shift +6h
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(isoLike)) {
    isoLike += 'Z';
  }
  return Date.parse(isoLike);
}

export function toDhakaDateKey(input: string | number | null | undefined): string {
  if (input === null || input === undefined || input === '') return '';
  const ms = parseTimestampMs(input);
  if (!Number.isFinite(ms)) {
    const raw = String(input).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
    return '';
  }
  const dhakaMs = ms + 6 * 60 * 60 * 1000;
  return new Date(dhakaMs).toISOString().slice(0, 10);
}

function emptyBucket(): SubordinateStatsBucket {
  return { registers: 0, depositCount: 0, depositAmount: 0, firstDepositCount: 0 };
}

export function buildReferralMaps(users: NormalizedUser[]) {
  const byInvite = new Map<string, NormalizedUser>();
  const byId = new Map<string, NormalizedUser>();
  const childrenByReferrerId = new Map<string, NormalizedUser[]>();

  for (const u of users) {
    byId.set(u.id, u);
    const inv = normalizeCode(u.inviteCode);
    if (inv) byInvite.set(inv, u);
  }

  for (const u of users) {
    const ref = normalizeCode(u.referredBy);
    if (!ref) continue;
    const parent = byInvite.get(ref) || byId.get(ref);
    if (!parent || parent.id === u.id) continue;
    const list = childrenByReferrerId.get(parent.id) || [];
    list.push(u);
    childrenByReferrerId.set(parent.id, list);
  }

  return { byInvite, byId, childrenByReferrerId };
}

export function getTeamSubordinates(
  rootUserId: string,
  childrenByReferrerId: Map<string, NormalizedUser[]>,
  maxDepth = 6
): Array<{ user: NormalizedUser; level: number }> {
  const visited = new Set<string>([rootUserId]);
  const result: Array<{ user: NormalizedUser; level: number }> = [];
  let currentLevel: NormalizedUser[] = [
    ...(childrenByReferrerId.get(rootUserId) || []),
  ].filter((u) => {
    if (visited.has(u.id)) return false;
    visited.add(u.id);
    return true;
  });

  for (let lvl = 1; lvl <= maxDepth && currentLevel.length > 0; lvl++) {
    const nextLevel: NormalizedUser[] = [];
    for (const child of currentLevel) {
      result.push({ user: child, level: lvl });
      const grandchildren = childrenByReferrerId.get(child.id) || [];
      for (const gc of grandchildren) {
        if (!visited.has(gc.id)) {
          visited.add(gc.id);
          nextLevel.push(gc);
        }
      }
    }
    currentLevel = nextLevel;
  }

  return result;
}

export interface UserActivityMetrics {
  completedDeposits: SubordinateDepositEntry[];
  betsByDate: Record<string, number>;
  totalDeposit: number;
  depositCount: number;
  totalBet: number;
  betCount: number;
}

export function buildUserActivityMap(
  users: NormalizedUser[],
  txs: NormalizedTx[],
  bets: NormalizedBet[]
): Map<string, UserActivityMetrics> {
  const map = new Map<string, UserActivityMetrics>();
  for (const u of users) {
    map.set(u.id, {
      completedDeposits: [],
      betsByDate: {},
      totalDeposit: 0,
      depositCount: 0,
      totalBet: 0,
      betCount: 0,
    });
  }

  // Group completed deposits from transactions
  for (const t of txs) {
    if (t.type !== 'Deposit' || t.status !== 'Completed') continue;
    let m = map.get(t.userId);
    if (!m) continue;
    const amt = Number(t.receivedAmount ?? t.amount ?? 0);
    if (!Number.isFinite(amt) || amt <= 0) continue;
    m.completedDeposits.push({
      id: t.id,
      amount: round2(amt),
      method: t.method || 'Deposit',
      timestamp: t.timestamp || '',
    });
    m.totalDeposit = round2(m.totalDeposit + amt);
    m.depositCount += 1;
  }

  // Sort deposits newest first using true UTC epoch ms (avoids 'T' vs ' ' lexical mismatch)
  for (const m of map.values()) {
    m.completedDeposits.sort((a, b) => {
      const ma = parseTimestampMs(a.timestamp);
      const mb = parseTimestampMs(b.timestamp);
      if (Number.isFinite(ma) && Number.isFinite(mb)) return mb - ma;
      return (b.timestamp || '').localeCompare(a.timestamp || '');
    });
  }

  // Fallback to user.totalDeposit if admin manually added balance as deposit
  for (const u of users) {
    const m = map.get(u.id);
    if (m && u.totalDeposit > m.totalDeposit) {
      m.totalDeposit = round2(u.totalDeposit);
      if (m.depositCount === 0 && m.totalDeposit > 0) m.depositCount = 1;
    }
  }

  // Lottery bets (l7_bets)
  for (const b of bets) {
    const m = map.get(b.userId);
    if (!m) continue;
    const amt = Number(b.amount || 0);
    if (!Number.isFinite(amt) || amt <= 0) continue;
    m.totalBet = round2(m.totalBet + amt);
    m.betCount += 1;
    const dk = toDhakaDateKey(b.timestamp);
    if (dk) m.betsByDate[dk] = round2((m.betsByDate[dk] || 0) + amt);
  }

  // Non-lottery game play transactions (Aviator/Crash, Super Ace) — skip WinGo/K3/5D/TRX duplicates already in l7_bets
  for (const t of txs) {
    if (t.type !== 'Game Play') continue;
    const methodLower = String(t.method || '').toLowerCase();
    const isAlreadyInBets =
      methodLower.includes('wingo') ||
      methodLower.includes('k3') ||
      methodLower.includes('5d') ||
      methodLower.includes('trx');
    if (isAlreadyInBets) continue;
    const m = map.get(t.userId);
    if (!m) continue;
    const amt = Number(t.amount || 0);
    if (!Number.isFinite(amt) || amt <= 0) continue;
    m.totalBet = round2(m.totalBet + amt);
    m.betCount += 1;
    const dk = toDhakaDateKey(t.timestamp);
    if (dk) m.betsByDate[dk] = round2((m.betsByDate[dk] || 0) + amt);
  }

  return map;
}

export function createEmptyLedgerState(now = Date.now()): AgencyCommissionState {
  return {
    lastRunAt: now,
    entries: {},
  };
}

export interface SettlementPayout {
  userId: string;
  amount: number;
  levelBreakdown: Record<string, number>;
  periodLabel: string;
  settledAt: string;
  id: string;
}

export function computeAgencySettlements(
  users: NormalizedUser[],
  txs: NormalizedTx[],
  bets: NormalizedBet[],
  prevState: AgencyCommissionState,
  now = Date.now(),
  makeId: () => string
): { payouts: SettlementPayout[]; nextState: AgencyCommissionState } {
  const { childrenByReferrerId } = buildReferralMaps(users);
  const activity = buildUserActivityMap(users, txs, bets);

  const nextEntries: Record<string, AgencyCommissionLedgerEntry> = {};
  for (const [uid, entry] of Object.entries(prevState.entries || {})) {
    nextEntries[uid] = {
      totalSettledCommission: Number(entry.totalSettledCommission || 0),
      settledBySubordinate: { ...(entry.settledBySubordinate || {}) },
      lastSettledAt: Number(entry.lastSettledAt || prevState.lastRunAt || now),
      history: Array.isArray(entry.history) ? entry.history.slice(0, 40) : [],
    };
  }

  const payouts: SettlementPayout[] = [];
  const settledIso = new Date(now).toISOString();
  const periodLabel = settledIso.slice(0, 16).replace('T', ' ');

  for (const agent of users) {
    // Security rule: never pay any bonus/commission to an account that has not completed a real deposit
    if (!agent.hasDeposited || Number(agent.totalDeposit || 0) <= 0) continue;
    const subs = getTeamSubordinates(agent.id, childrenByReferrerId, 6);
    if (subs.length === 0) continue;

    let teamDeposit = 0;
    let teamBet = 0;
    for (const s of subs) {
      const m = activity.get(s.user.id);
      if (!m) continue;
      teamDeposit += m.totalDeposit;
      teamBet += m.totalBet;
    }

    const tier = resolveRebateTier(subs.length, teamBet, teamDeposit);
    const entry: AgencyCommissionLedgerEntry = nextEntries[agent.id] || {
      totalSettledCommission: 0,
      settledBySubordinate: {},
      lastSettledAt: prevState.lastRunAt || now,
      history: [],
    };

    let totalPending = 0;
    const pendingBySub: Record<string, number> = {};
    const levelBreakdown: Record<string, number> = {};

    for (const s of subs) {
      const m = activity.get(s.user.id);
      if (!m || m.totalBet <= 0) continue;
      const ratePct = tier.rates[s.level - 1] ?? 0;
      const lifetime = round4((m.totalBet * ratePct) / 100);
      const already = Number(entry.settledBySubordinate[s.user.id] || 0);
      const pending = round4(lifetime - already);
      if (pending > 0) {
        pendingBySub[s.user.id] = pending;
        totalPending = round4(totalPending + pending);
        const key = `L${s.level}`;
        levelBreakdown[key] = round4((levelBreakdown[key] || 0) + pending);
      }
    }

    const payoutAmount = round2(totalPending);
    if (payoutAmount >= 0.01) {
      const id = makeId();
      for (const [subId, addAmt] of Object.entries(pendingBySub)) {
        entry.settledBySubordinate[subId] = round4(
          Number(entry.settledBySubordinate[subId] || 0) + addAmt
        );
      }
      entry.totalSettledCommission = round2(entry.totalSettledCommission + payoutAmount);
      entry.lastSettledAt = now;
      entry.history.unshift({
        id,
        amount: payoutAmount,
        settledAt: settledIso,
        periodLabel,
        levelBreakdown,
      });
      entry.history = entry.history.slice(0, 40);
      nextEntries[agent.id] = entry;

      payouts.push({
        userId: agent.id,
        amount: payoutAmount,
        levelBreakdown,
        periodLabel,
        settledAt: settledIso,
        id,
      });
    } else if (nextEntries[agent.id]) {
      nextEntries[agent.id].lastSettledAt = now;
    }
  }

  return {
    payouts,
    nextState: {
      lastRunAt: now,
      entries: nextEntries,
    },
  };
}

export function buildPromotionSummary(
  rootUserId: string,
  users: NormalizedUser[],
  txs: NormalizedTx[],
  bets: NormalizedBet[],
  state: AgencyCommissionState,
  now = Date.now()
): PromotionSummaryPayload {
  const { childrenByReferrerId } = buildReferralMaps(users);
  const activity = buildUserActivityMap(users, txs, bets);
  const subs = getTeamSubordinates(rootUserId, childrenByReferrerId, 6);
  const entry = state.entries?.[rootUserId];
  const settledMap = entry?.settledBySubordinate || {};

  const todayKey = toDhakaDateKey(now);
  const yesterdayKey = toDhakaDateKey(now - 24 * 60 * 60 * 1000);

  let teamDepositCount = 0;
  let teamDepositAmount = 0;
  let teamFirstDepositCount = 0;
  let teamBet = 0;
  let teamRegisters = 0;

  let directRegisters = 0;
  let directDepositCount = 0;
  let directDepositAmount = 0;
  let directFirstDepositCount = 0;

  for (const s of subs) {
    const m = activity.get(s.user.id);
    const depCnt = m?.depositCount ?? 0;
    const depAmt = m?.totalDeposit ?? 0;
    const betAmt = m?.totalBet ?? 0;
    const isFirstDep = depAmt > 0 || s.user.hasDeposited;

    teamBet += betAmt;
    if (s.level === 1) {
      directRegisters += 1;
      directDepositCount += depCnt;
      directDepositAmount += depAmt;
      if (isFirstDep) directFirstDepositCount += 1;
    } else {
      teamRegisters += 1;
      teamDepositCount += depCnt;
      teamDepositAmount += depAmt;
      if (isFirstDep) teamFirstDepositCount += 1;
    }
  }

  const allTeamDeposit = teamDepositAmount + directDepositAmount;
  const tier = resolveRebateTier(subs.length, teamBet, allTeamDeposit);

  const levelBreakdown: PromotionLevelStat[] = [1, 2, 3, 4, 5, 6].map((lvl) => ({
    level: lvl,
    count: 0,
    depositCount: 0,
    depositAmount: 0,
    firstDepositCount: 0,
    betAmount: 0,
    ratePercent: tier.rates[lvl - 1],
    rateLabel: tier.rateLabels[lvl - 1],
    commissionTotal: 0,
    commissionSettled: 0,
    commissionPending: 0,
  }));

  const dailyMap = new Map<string, DailyAgencyRecord>();
  const ensureDay = (dateKey: string): DailyAgencyRecord => {
    const k = dateKey || todayKey;
    let rec = dailyMap.get(k);
    if (!rec) {
      rec = {
        date: k,
        direct: emptyBucket(),
        team: emptyBucket(),
        totalBet: 0,
        commissionEarned: 0,
      };
      dailyMap.set(k, rec);
    }
    return rec;
  };
  ensureDay(todayKey);

  let totalCommission = 0;
  let settledCommission = 0;
  let pendingCommission = 0;

  const subordinates: SubordinateRow[] = subs.map((s) => {
    const m = activity.get(s.user.id) || {
      completedDeposits: [],
      betsByDate: {},
      totalDeposit: 0,
      depositCount: 0,
      totalBet: 0,
      betCount: 0,
    };
    const ratePercent = tier.rates[s.level - 1];
    const rateLabel = tier.rateLabels[s.level - 1];
    const commTotal = round4((m.totalBet * ratePercent) / 100);
    const commSettled = round4(Number(settledMap[s.user.id] || 0));
    const commPending = round4(Math.max(0, commTotal - commSettled));
    const isDirect = s.level === 1;

    // Daily register count
    const joinKey = toDhakaDateKey(s.user.createdAt);
    if (joinKey) {
      const dr = ensureDay(joinKey);
      if (isDirect) dr.direct.registers += 1;
      else dr.team.registers += 1;
    }

    // Daily deposit count / amount / first-deposit count
    const firstDepositObj =
      m.completedDeposits.length > 0
        ? m.completedDeposits[m.completedDeposits.length - 1]
        : null;
    const firstDeposit = firstDepositObj ? firstDepositObj.timestamp : null;
    const lastDeposit =
      m.completedDeposits.length > 0 ? m.completedDeposits[0].timestamp : null;

    let todayDeposit = 0;
    let todayDepositCount = 0;
    const firstDepKey = firstDepositObj ? toDhakaDateKey(firstDepositObj.timestamp) : '';
    if (firstDepKey) {
      const dr = ensureDay(firstDepKey);
      if (isDirect) dr.direct.firstDepositCount += 1;
      else dr.team.firstDepositCount += 1;
    }
    for (const d of m.completedDeposits) {
      const dk = toDhakaDateKey(d.timestamp);
      if (dk) {
        const dr = ensureDay(dk);
        if (isDirect) {
          dr.direct.depositCount += 1;
          dr.direct.depositAmount = round2(dr.direct.depositAmount + d.amount);
        } else {
          dr.team.depositCount += 1;
          dr.team.depositAmount = round2(dr.team.depositAmount + d.amount);
        }
        if (dk === todayKey) {
          todayDeposit = round2(todayDeposit + d.amount);
          todayDepositCount += 1;
        }
      }
    }

    // Daily betting & commission earned
    let todayBet = 0;
    let todayComm = 0;
    for (const [dk, betSum] of Object.entries(m.betsByDate)) {
      const dr = ensureDay(dk);
      const dayComm = round4((betSum * ratePercent) / 100);
      dr.totalBet = round2(dr.totalBet + betSum);
      dr.commissionEarned = round4(dr.commissionEarned + dayComm);
      if (dk === todayKey) {
        todayBet = round2(todayBet + betSum);
        todayComm = round4(todayComm + dayComm);
      }
    }

    const lb = levelBreakdown[s.level - 1];
    lb.count += 1;
    lb.depositCount += m.depositCount;
    lb.depositAmount = round2(lb.depositAmount + m.totalDeposit);
    if (m.totalDeposit > 0 || s.user.hasDeposited) lb.firstDepositCount += 1;
    lb.betAmount = round2(lb.betAmount + m.totalBet);
    lb.commissionTotal = round4(lb.commissionTotal + commTotal);
    lb.commissionSettled = round4(lb.commissionSettled + commSettled);
    lb.commissionPending = round4(lb.commissionPending + commPending);

    totalCommission = round4(totalCommission + commTotal);
    settledCommission = round4(settledCommission + commSettled);
    pendingCommission = round4(pendingCommission + commPending);

    return {
      id: s.user.id,
      username: s.user.username,
      maskedPhone: maskPhoneNumber(s.user.phone),
      level: s.level,
      joinedAt: s.user.createdAt,
      totalDeposit: m.totalDeposit,
      depositCount: m.depositCount,
      todayDeposit,
      todayDepositCount,
      firstDepositDate: firstDeposit,
      lastDepositDate: lastDeposit,
      deposits: m.completedDeposits.slice(0, 12),
      totalBet: m.totalBet,
      todayBet,
      betCount: m.betCount,
      ratePercent,
      rateLabel,
      commissionTotal: commTotal,
      todayCommission: todayComm,
      commissionSettled: commSettled,
      commissionPending: commPending,
    };
  });

  // Sort subordinates: level ascending, then newest registration first
  subordinates.sort((a, b) => {
    if (a.level !== b.level) return a.level - b.level;
    const ma = parseTimestampMs(a.joinedAt);
    const mb = parseTimestampMs(b.joinedAt);
    if (Number.isFinite(ma) && Number.isFinite(mb)) return mb - ma;
    return (b.joinedAt || '').localeCompare(a.joinedAt || '');
  });

  const dailyRecords = Array.from(dailyMap.values()).sort((a, b) =>
    b.date.localeCompare(a.date)
  );
  const todayRec = dailyMap.get(todayKey) || {
    date: todayKey,
    direct: emptyBucket(),
    team: emptyBucket(),
    totalBet: 0,
    commissionEarned: 0,
  };
  const yesterdayRec = dailyMap.get(yesterdayKey);

  const history = Array.isArray(entry?.history) ? entry.history : [];
  const yesterdayFromHistory = round2(
    history
      .filter((h) => toDhakaDateKey(h.settledAt) === yesterdayKey)
      .reduce((acc, h) => acc + Number(h.amount || 0), 0)
  );
  const yesterdayCommission =
    yesterdayFromHistory > 0
      ? yesterdayFromHistory
      : round4(yesterdayRec?.commissionEarned ?? 0);

  const lastRunAt = Number(state.lastRunAt || now);
  const nextSettlementAtMs =
    lastRunAt + COMMISSION_SETTLEMENT_INTERVAL_MS > now
      ? lastRunAt + COMMISSION_SETTLEMENT_INTERVAL_MS
      : now + COMMISSION_SETTLEMENT_INTERVAL_MS;

  return {
    rebateLevel: tier.level,
    rebateLabel: tier.label,
    rates: tier.rates,
    rateLabels: tier.rateLabels,
    todayKey,
    todayDirect: todayRec.direct,
    todayTeam: todayRec.team,
    todayCommission: round4(todayRec.commissionEarned),
    direct: {
      registers: directRegisters,
      depositCount: directDepositCount,
      depositAmount: round2(directDepositAmount),
      firstDepositCount: directFirstDepositCount,
    },
    team: {
      registers: teamRegisters,
      depositCount: teamDepositCount,
      depositAmount: round2(teamDepositAmount),
      firstDepositCount: teamFirstDepositCount,
    },
    totalTeamBet: round2(teamBet),
    totalCommission: round4(totalCommission),
    settledCommission: round2(entry?.totalSettledCommission ?? settledCommission),
    pendingCommission: round4(pendingCommission),
    yesterdayCommission,
    lastSettledAt: entry?.lastSettledAt ? new Date(entry.lastSettledAt).toISOString() : null,
    nextSettlementAt: new Date(nextSettlementAtMs).toISOString(),
    intervalHours: 12,
    levelBreakdown,
    subordinates,
    dailyRecords,
    settlementHistory: history,
  };
}
