import { calculateWinGoNetPayout, calculateWinGoWinFee } from './gameService';

export type LotteryGameType = 'k3' | '5d' | 'trx';
export type LotteryInterval = '1m' | '3m' | '5m' | '10m';

export const BDT_PER_USD = 120;

export const LOTTERY_INTERVALS: { key: LotteryInterval; label: string; seconds: number }[] = [
  { key: '1m', label: '1Min', seconds: 60 },
  { key: '3m', label: '3Min', seconds: 180 },
  { key: '5m', label: '5Min', seconds: 300 },
  { key: '10m', label: '10Min', seconds: 600 },
];

export const LOTTERY_DURATION_SECONDS: Record<LotteryInterval, number> = {
  '1m': 60,
  '3m': 180,
  '5m': 300,
  '10m': 600,
};

export const K3_TOTAL_ODDS: Record<number, number> = {
  3: 207.36,
  4: 69.12,
  5: 34.56,
  6: 20.74,
  7: 13.83,
  8: 9.88,
  9: 8.3,
  10: 7.68,
  11: 7.68,
  12: 8.3,
  13: 9.88,
  14: 13.83,
  15: 20.74,
  16: 34.56,
  17: 69.12,
  18: 207.36,
};

export function bdtToUsd(bdt: number): number {
  if (!Number.isFinite(bdt)) return 0;
  return Number((bdt / BDT_PER_USD).toFixed(2));
}

export function formatUsdFromBdt(bdt: number): string {
  return `$${bdtToUsd(bdt).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function getLotteryPeriodId(
  game: LotteryGameType,
  mode: LotteryInterval,
  offset = 0
): string {
  const now = new Date();
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const gameCode = game === 'k3' ? '101' : game === '5d' ? '102' : '103';
  const modeCode = mode === '1m' ? '01' : mode === '3m' ? '03' : mode === '5m' ? '05' : '10';
  const duration = LOTTERY_DURATION_SECONDS[mode];
  const secondsToday = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const slot = Math.floor(secondsToday / duration) + offset + 10980;
  return `${datePart}${gameCode}${modeCode}${String(slot).padStart(6, '0')}`;
}

export function getLotteryRemainingSeconds(mode: LotteryInterval): number {
  const now = new Date();
  const duration = LOTTERY_DURATION_SECONDS[mode];
  const secondsToday = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const rem = duration - (secondsToday % duration);
  return rem === 0 ? duration : rem;
}

export interface K3DrawResult {
  game: 'k3';
  mode: LotteryInterval;
  period: string;
  dice: [number, number, number];
  sum: number;
  size: 'Big' | 'Small';
  parity: 'Odd' | 'Even';
  timestamp: string;
}

export interface FiveDDrawResult {
  game: '5d';
  mode: LotteryInterval;
  period: string;
  digits: [number, number, number, number, number]; // A, B, C, D, E
  sum: number;
  size: 'Big' | 'Small';
  parity: 'Odd' | 'Even';
  timestamp: string;
}

export interface TrxDrawResult {
  game: 'trx';
  mode: LotteryInterval;
  period: string;
  number: number; // Last digit of hash
  digits: [number, number, number, number, number]; // Last 5 numeric digits for ticket display
  size: 'Big' | 'Small';
  colors: ('green' | 'red' | 'violet')[];
  blockHeight: number;
  blockTime: string;
  hash: string;
  timestamp: string;
}

export type LotteryDrawResult = K3DrawResult | FiveDDrawResult | TrxDrawResult;

function cryptoRandInt(maxExclusive: number): number {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
    const buf = new Uint32Array(1);
    let rand = 0;
    do {
      window.crypto.getRandomValues(buf);
      rand = buf[0];
    } while (rand >= limit);
    return rand % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

function getTrxColors(num: number): ('green' | 'red' | 'violet')[] {
  if (num === 0) return ['red', 'violet'];
  if (num === 5) return ['green', 'violet'];
  if ([1, 3, 7, 9].includes(num)) return ['green'];
  return ['red'];
}

export function buildLocalTrxDraw(
  period: string,
  mode: LotteryInterval,
  forcedNumber?: number,
  createdAt?: Date
): TrxDrawResult {
  const num = typeof forcedNumber === 'number' ? forcedNumber : cryptoRandInt(10);
  const digits: [number, number, number, number, number] = [
    cryptoRandInt(10),
    cryptoRandInt(10),
    cryptoRandInt(10),
    cryptoRandInt(10),
    num,
  ];
  // Deterministic realistic Tron block metadata derived from period string
  const seed = Array.from(period).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const blockHeight = 68000000 + (seed % 2900000);
  const hexChars = '0123456789abcdef';
  let prefix = '';
  let h = seed;
  for (let i = 0; i < 4; i++) {
    h = (h * 1103515245 + 12345) >>> 0;
    prefix += hexChars[h % 16];
  }
  const hash = `000...${prefix}${num}`;
  const dt = createdAt || new Date();
  const blockTime = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}:${String(dt.getSeconds()).padStart(2, '0')}`;
  return {
    game: 'trx',
    mode,
    period,
    number: num,
    digits,
    size: num >= 5 ? 'Big' : 'Small',
    colors: getTrxColors(num),
    blockHeight,
    blockTime,
    hash,
    timestamp: dt.toLocaleTimeString(),
  };
}

export function createInitialLotteryHistory(
  game: 'k3',
  mode: LotteryInterval
): K3DrawResult[];
export function createInitialLotteryHistory(
  game: '5d',
  mode: LotteryInterval
): FiveDDrawResult[];
export function createInitialLotteryHistory(
  game: 'trx',
  mode: LotteryInterval
): TrxDrawResult[];
export function createInitialLotteryHistory(
  game: LotteryGameType,
  mode: LotteryInterval
): LotteryDrawResult[] {
  const dur = LOTTERY_DURATION_SECONDS[mode] * 1000;
  const now = Date.now();
  return Array.from({ length: 30 }, (_, idx) => {
    const period = getLotteryPeriodId(game, mode, -(idx + 1));
    const dt = new Date(now - (idx + 1) * dur);
    if (game === 'k3') {
      const dice: [number, number, number] = [
        cryptoRandInt(6) + 1,
        cryptoRandInt(6) + 1,
        cryptoRandInt(6) + 1,
      ];
      const sum = dice[0] + dice[1] + dice[2];
      return {
        game: 'k3',
        mode,
        period,
        dice,
        sum,
        size: sum >= 11 ? 'Big' : 'Small',
        parity: sum % 2 === 0 ? 'Even' : 'Odd',
        timestamp: dt.toLocaleTimeString(),
      };
    }
    if (game === '5d') {
      const digits: [number, number, number, number, number] = [
        cryptoRandInt(10),
        cryptoRandInt(10),
        cryptoRandInt(10),
        cryptoRandInt(10),
        cryptoRandInt(10),
      ];
      const sum = digits.reduce((a, b) => a + b, 0);
      return {
        game: '5d',
        mode,
        period,
        digits,
        sum,
        size: sum >= 23 ? 'Big' : 'Small',
        parity: sum % 2 === 0 ? 'Even' : 'Odd',
        timestamp: dt.toLocaleTimeString(),
      };
    }
    return buildLocalTrxDraw(period, mode, undefined, dt);
  });
}

// =====================================================================
// Exact Win Multipliers (matches WinGo 2% fee-on-win system!)
// =====================================================================

export function evaluateK3Multiplier(rawSelection: string, dice: [number, number, number]): number {
  const sel = rawSelection.startsWith('K3:') ? rawSelection.slice(3) : rawSelection;
  const sum = dice[0] + dice[1] + dice[2];
  const sorted = [...dice].sort((a, b) => a - b);
  const counts: Record<number, number> = {};
  for (const d of dice) counts[d] = (counts[d] || 0) + 1;
  const maxCount = Math.max(...Object.values(counts));

  if (sel === 'Big') return sum >= 11 ? 2 : 0;
  if (sel === 'Small') return sum <= 10 ? 2 : 0;
  if (sel === 'Odd') return sum % 2 === 1 ? 2 : 0;
  if (sel === 'Even') return sum % 2 === 0 ? 2 : 0;

  if (sel.startsWith('Total:')) {
    const target = Number(sel.slice(6));
    return target === sum ? K3_TOTAL_ODDS[target] || 0 : 0;
  }
  if (sel === 'Any3Same') {
    return maxCount === 3 ? 34.56 : 0;
  }
  if (sel.startsWith('3Same:')) {
    const digit = Number(sel.slice(6));
    return maxCount === 3 && dice[0] === digit ? 207.36 : 0;
  }
  if (sel.startsWith('2Same:')) {
    const digit = Number(sel.slice(6));
    return (counts[digit] || 0) >= 2 ? 13.83 : 0;
  }
  if (sel === '3Consecutive') {
    return sorted[1] === sorted[0] + 1 && sorted[2] === sorted[1] + 1 ? 8.64 : 0;
  }
  if (sel.startsWith('Diff3:')) {
    const picks = sel
      .slice(6)
      .split(',')
      .map(Number)
      .filter((n) => n >= 1 && n <= 6);
    if (picks.length !== 3) return 0;
    const uniqueDice = new Set(dice);
    return picks.every((p) => uniqueDice.has(p)) ? 34.56 : 0;
  }
  return 0;
}

export function evaluateFiveDMultiplier(
  rawSelection: string,
  digits: [number, number, number, number, number]
): number {
  const sel = rawSelection.startsWith('5D:') ? rawSelection.slice(3) : rawSelection;
  const parts = sel.split(':');
  if (parts.length !== 2) return 0;
  const [pos, pick] = parts;
  const sum = digits.reduce((a, b) => a + b, 0);

  if (pos === 'SUM') {
    if (pick === 'Big') return sum >= 23 ? 2 : 0;
    if (pick === 'Small') return sum <= 22 ? 2 : 0;
    if (pick === 'Odd') return sum % 2 === 1 ? 2 : 0;
    if (pick === 'Even') return sum % 2 === 0 ? 2 : 0;
    return 0;
  }

  const idx = ['A', 'B', 'C', 'D', 'E'].indexOf(pos);
  if (idx === -1) return 0;
  const val = digits[idx];
  if (pick === 'Big') return val >= 5 ? 2 : 0;
  if (pick === 'Small') return val <= 4 ? 2 : 0;
  if (pick === 'Odd') return val % 2 === 1 ? 2 : 0;
  if (pick === 'Even') return val % 2 === 0 ? 2 : 0;
  const n = Number(pick);
  if (!Number.isNaN(n) && pick.trim() !== '' && n === val) return 9;
  return 0;
}

export function evaluateTrxMultiplier(
  rawSelection: string,
  number: number
): number {
  const sel = rawSelection.startsWith('TRX:') ? rawSelection.slice(4) : rawSelection;
  const colors = getTrxColors(number);
  const size = number >= 5 ? 'Big' : 'Small';
  if (sel === 'Green') return number === 5 ? 1.5 : colors.includes('green') ? 2 : 0;
  if (sel === 'Red') return number === 0 ? 1.5 : colors.includes('red') ? 2 : 0;
  if (sel === 'Violet') return colors.includes('violet') ? 4.5 : 0;
  if (sel === 'Big') return size === 'Big' ? 2 : 0;
  if (sel === 'Small') return size === 'Small' ? 2 : 0;
  const n = Number(sel);
  if (!Number.isNaN(n) && sel.trim() !== '' && n === number) return 9;
  return 0;
}

export function evaluateLotterySelectionPayout(
  rawSelection: string,
  amount: number,
  result: LotteryDrawResult
): { payout: number; fee: number } {
  let mult = 0;
  if (result.game === 'k3' && rawSelection.startsWith('K3:')) {
    mult = evaluateK3Multiplier(rawSelection, result.dice);
  } else if (result.game === '5d' && rawSelection.startsWith('5D:')) {
    mult = evaluateFiveDMultiplier(rawSelection, result.digits);
  } else if (result.game === 'trx' && rawSelection.startsWith('TRX:')) {
    mult = evaluateTrxMultiplier(rawSelection, result.number);
  }
  if (mult <= 0) return { payout: 0, fee: 0 };
  return {
    payout: calculateWinGoNetPayout(amount, mult),
    fee: calculateWinGoWinFee(amount, mult),
  };
}

export function parseLotterySelection(raw: string): {
  game: LotteryGameType | null;
  label: string;
} {
  if (raw.startsWith('K3:')) return { game: 'k3', label: raw.slice(3).replace(':', ' ') };
  if (raw.startsWith('5D:')) return { game: '5d', label: raw.slice(3).replace(':', ' · ') };
  if (raw.startsWith('TRX:')) return { game: 'trx', label: raw.slice(4) };
  return { game: null, label: raw };
}
