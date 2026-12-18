export type CrashFlightPhase = 'waiting' | 'flying' | 'crashed';
export type CrashBetTabMode = 'bet' | 'auto';

export interface CrashBetPanelState {
  tab: CrashBetTabMode;
  stake: number;
  stakeInput: string;
  autoBet: boolean;
  autoCashout: boolean;
  autoTargetInput: string;
  queued: boolean;
  active: boolean;
  activeStake: number;
  cashedOutMult: number | null;
  cashedOutPayout: number;
}

export interface CrashSimPlayer {
  id: string;
  user: string;
  initial: string;
  color: string;
  bet: number;
  targetCashout: number | null;
  cashedMult: number | null;
  payout: number | null;
}

export interface MyCrashBetRecord {
  id: string;
  round: number;
  bet: number;
  mult: number | null;
  payout: number;
  crashPoint: number;
  time: string;
}

export interface CrashAwayOutcome {
  id: number;
  round: number;
  won: boolean;
  mult: number;
  bet: number;
  payout: number;
}

export interface CrashPreviousHand {
  round: number;
  crashPoint: number;
  players: CrashSimPlayer[];
}

export const INITIAL_CRASH_MULTIPLIERS = [
  2.67, 1.11, 1.58, 4.74, 1.15, 2.01, 12.48, 1.84, 3.12, 1.04, 6.25, 2.33,
];

const SIM_USERS = [
  { user: 's***1', initial: 'S', color: '#0EA5E9' },
  { user: 'u***9', initial: 'U', color: '#8B5CF6' },
  { user: 'o***8', initial: 'O', color: '#22C55E' },
  { user: 'i***5', initial: 'I', color: '#06B6D4' },
  { user: 'p***2', initial: 'P', color: '#0284C7' },
  { user: 'h***1', initial: 'H', color: '#A855F7' },
  { user: 'd***8', initial: 'D', color: '#3B82F6' },
  { user: 'a***7', initial: 'A', color: '#EF4444' },
  { user: 'k***4', initial: 'K', color: '#F59E0B' },
  { user: 'r***6', initial: 'R', color: '#10B981' },
  { user: 'm***3', initial: 'M', color: '#EC4899' },
  { user: 'n***0', initial: 'N', color: '#6366F1' },
  { user: 't***5', initial: 'T', color: '#14B8A6' },
  { user: 'b***2', initial: 'B', color: '#F97316' },
  { user: 'v***9', initial: 'V', color: '#8B5CF6' },
  { user: 'z***4', initial: 'Z', color: '#0EA5E9' },
];

export const TOP_CRASH_WINS = [
  { id: 'top-1', user: 'k***9', initial: 'K', color: '#F59E0B', bet: 200, mult: 14.82, payout: 2964.0 },
  { id: 'top-2', user: 's***1', initial: 'S', color: '#0EA5E9', bet: 250, mult: 9.40, payout: 2350.0 },
  { id: 'top-3', user: 'h***1', initial: 'H', color: '#A855F7', bet: 150, mult: 11.20, payout: 1680.0 },
  { id: 'top-4', user: 'm***3', initial: 'M', color: '#EC4899', bet: 100, mult: 8.65, payout: 865.0 },
  { id: 'top-5', user: 'u***9', initial: 'U', color: '#8B5CF6', bet: 200, mult: 3.95, payout: 790.0 },
];

export interface CrashPointContext {
  hasActiveBet: boolean;
  totalStake: number;
  recentWinStreak: number;
  autoCashoutTargets: number[];
  lastCrashPoint?: number;
}

type VolatilityRegime = 'cold' | 'choppy' | 'bait' | 'surge';

let currentRegime: VolatilityRegime = 'choppy';
let regimeRoundsRemaining = 3;

function pickNextRegime(): void {
  const r = Math.random();
  if (r < 0.42) {
    currentRegime = 'cold';
    regimeRoundsRemaining = 2 + Math.floor(Math.random() * 4);
  } else if (r < 0.78) {
    currentRegime = 'choppy';
    regimeRoundsRemaining = 2 + Math.floor(Math.random() * 3);
  } else if (r < 0.93) {
    currentRegime = 'bait';
    regimeRoundsRemaining = 1;
  } else {
    currentRegime = 'surge';
    regimeRoundsRemaining = 1 + Math.floor(Math.random() * 2);
  }
}

export function generateCrashPoint(ctx?: CrashPointContext): number {
  if (regimeRoundsRemaining <= 0) {
    pickNextRegime();
  }
  regimeRoundsRemaining -= 1;

  const hasBet = ctx?.hasActiveBet ?? false;
  const winStreak = ctx?.recentWinStreak ?? 0;
  const stake = ctx?.totalStake ?? 0;
  const autoTargets = (ctx?.autoCashoutTargets ?? []).filter((t) => t >= 1.02);
  const minAutoTarget = autoTargets.length > 0 ? Math.min(...autoTargets) : null;

  const r = Math.random();

  // Spectators (no active bet) still see realistic hard Spribe volatility with tempting high flights
  if (!hasBet) {
    if (currentRegime === 'cold') {
      if (r < 0.14) return 1.0;
      if (r < 0.62) return Number((1.01 + Math.random() * 0.36).toFixed(2));
      if (r < 0.88) return Number((1.38 + Math.random() * 0.65).toFixed(2));
      return Number((2.05 + Math.random() * 2.2).toFixed(2));
    }
    if (currentRegime === 'bait') {
      currentRegime = 'cold';
      regimeRoundsRemaining = 3 + Math.floor(Math.random() * 3);
      return Number((3.1 + Math.pow(Math.random(), 0.8) * 7.8).toFixed(2));
    }
    if (currentRegime === 'surge') {
      if (r < 0.18) return 1.0;
      if (r < 0.45) return Number((1.05 + Math.random() * 0.45).toFixed(2));
      return Number((6.5 + Math.pow(Math.random(), 1.4) * 58).toFixed(2));
    }
    // Choppy default
    if (r < 0.11) return 1.0;
    if (r < 0.46) return Number((1.01 + Math.random() * 0.44).toFixed(2));
    if (r < 0.74) return Number((1.46 + Math.random() * 0.72).toFixed(2));
    if (r < 0.92) return Number((2.2 + Math.random() * 2.9).toFixed(2));
    return Number((5.2 + Math.random() * 14).toFixed(2));
  }

  // Player has an active bet: hard Spribe-like house pressure & unpredictable traps
  const streakPenalty = Math.min(0.14, winStreak * 0.055);
  const bigStakePenalty = stake >= 20 ? 0.07 : stake >= 5 ? 0.035 : 0;
  const instantBustProb = Math.min(0.28, 0.13 + streakPenalty + bigStakePenalty);

  // Instant 1.00x takeoff bust
  if (r < instantBustProb) {
    return 1.0;
  }

  // Cold/bait flip immediately punishes chasing after a big multiplier
  if (ctx?.lastCrashPoint && ctx.lastCrashPoint >= 3.0 && Math.random() < 0.64) {
    return Math.random() < 0.35
      ? 1.0
      : Number((1.01 + Math.random() * 0.24).toFixed(2));
  }

  // Early scalp trap (1.01x - 1.38x)
  const earlyBustCutoff = instantBustProb + 0.45;
  if (r < earlyBustCutoff) {
    const val = 1.01 + Math.pow(Math.random(), 1.25) * 0.37;
    if (minAutoTarget && val >= minAutoTarget) {
      return Math.max(1.0, Number((minAutoTarget - 0.02 - Math.random() * 0.08).toFixed(2)));
    }
    return Number(val.toFixed(2));
  }

  // Mid-low 2x hunter trap (1.39x - 1.94x)
  const midTrapCutoff = earlyBustCutoff + 0.22;
  if (r < midTrapCutoff) {
    let val = 1.39 + Math.random() * 0.55;
    if (minAutoTarget && minAutoTarget <= 2.3 && Math.random() < 0.62) {
      val = Math.max(1.04, minAutoTarget - 0.02 - Math.random() * 0.22);
    }
    return Number(val.toFixed(2));
  }

  // Unpredictable win windows (~20% total across active bet rounds) so timing stays unreadable
  if (r < midTrapCutoff + 0.13) {
    return Number((1.95 + Math.random() * 1.45).toFixed(2));
  }
  if (r < midTrapCutoff + 0.18) {
    return Number((3.4 + Math.random() * 4.5).toFixed(2));
  }
  return Number((8.0 + Math.pow(Math.random(), 1.7) * 32).toFixed(2));
}

export function generateRoundSimPlayers(): CrashSimPlayer[] {
  const stakes = [200, 200, 150, 150, 100, 100, 75, 50, 40, 25, 20, 15, 10, 10, 5, 5];
  return SIM_USERS.map((item, idx) => {
    const bet = stakes[idx] ?? 10;
    const willCash = Math.random() < 0.72;
    const targetCashout = willCash
      ? Number((1.12 + Math.pow(Math.random(), 2.2) * 5.2).toFixed(2))
      : null;
    return {
      id: `sim-${idx}-${Date.now()}`,
      user: item.user,
      initial: item.initial,
      color: item.color,
      bet,
      targetCashout,
      cashedMult: null,
      payout: null,
    };
  });
}

export function createInitialCrashPanel(defaultStake: number): CrashBetPanelState {
  return {
    tab: 'bet',
    stake: defaultStake,
    stakeInput: String(defaultStake),
    autoBet: false,
    autoCashout: false,
    autoTargetInput: '2.00',
    queued: false,
    active: false,
    activeStake: 0,
    cashedOutMult: null,
    cashedOutPayout: 0,
  };
}

export function getCrashMultBadgeClass(mult: number): string {
  if (mult >= 10) {
    return 'text-[#F472B6] border-[#EC4899]/45 bg-[#21111D]';
  }
  if (mult >= 2) {
    return 'text-[#C084FC] border-[#A855F7]/40 bg-[#181324]';
  }
  return 'text-[#38BDF8] border-[#38BDF8]/35 bg-[#111621]';
}
