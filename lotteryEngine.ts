export type LotteryGameType = 'k3' | '5d' | 'trx';
export type LotteryInterval = '1m' | '3m' | '5m' | '10m';

export const LOTTERY_GAMES: LotteryGameType[] = ['k3', '5d', 'trx'];
export const LOTTERY_INTERVAL_LIST: LotteryInterval[] = ['1m', '3m', '5m', '10m'];

export interface LotteryOverrideEntry {
  game: LotteryGameType;
  mode: LotteryInterval;
  dice?: [number, number, number];
  digits?: [number, number, number, number, number];
  number?: number;
  setAt: string;
}

export type LotteryOverridesMap = Record<string, LotteryOverrideEntry>;

const K3_ODDS: Record<number, number> = {
  3: 207.36, 4: 69.12, 5: 34.56, 6: 20.74, 7: 13.83, 8: 9.88,
  9: 8.3, 10: 7.68, 11: 7.68, 12: 8.3, 13: 9.88, 14: 13.83,
  15: 20.74, 16: 34.56, 17: 69.12, 18: 207.36,
};

const FEE_RATE = 0.02;

function netPayout(amount: number, mult: number): number {
  if (mult <= 0 || amount <= 0) return 0;
  return Number((amount * mult * (1 - FEE_RATE)).toFixed(2));
}

function winFee(amount: number, mult: number): number {
  if (mult <= 0 || amount <= 0) return 0;
  return Number((amount * mult * FEE_RATE).toFixed(2));
}

function getColors(num: number): ('green' | 'red' | 'violet')[] {
  if (num === 0) return ['red', 'violet'];
  if (num === 5) return ['green', 'violet'];
  if ([1, 3, 7, 9].includes(num)) return ['green'];
  return ['red'];
}

export function evalK3Mult(raw: string, dice: [number, number, number]): number {
  const sel = raw.startsWith('K3:') ? raw.slice(3) : raw;
  const sum = dice[0] + dice[1] + dice[2];
  const sorted = [...dice].sort((a, b) => a - b);
  const counts: Record<number, number> = {};
  for (const d of dice) counts[d] = (counts[d] || 0) + 1;
  const maxCount = Math.max(...Object.values(counts));

  if (sel === 'Big') return sum >= 11 ? 2 : 0;
  if (sel === 'Small') return sum <= 10 ? 2 : 0;
  if (sel === 'Odd') return sum % 2 === 1 ? 2 : 0;
  if (sel === 'Even') return sum % 2 === 0 ? 2 : 0;
  if (sel.startsWith('Total:')) return Number(sel.slice(6)) === sum ? K3_ODDS[sum] || 0 : 0;
  if (sel === 'Any3Same') return maxCount === 3 ? 34.56 : 0;
  if (sel.startsWith('3Same:')) return maxCount === 3 && dice[0] === Number(sel.slice(6)) ? 207.36 : 0;
  if (sel.startsWith('2Same:')) return (counts[Number(sel.slice(6))] || 0) >= 2 ? 13.83 : 0;
  if (sel === '3Consecutive') return sorted[1] === sorted[0] + 1 && sorted[2] === sorted[1] + 1 ? 8.64 : 0;
  if (sel.startsWith('Diff3:')) {
    const picks = sel.slice(6).split(',').map(Number).filter((n) => n >= 1 && n <= 6);
    if (picks.length !== 3) return 0;
    const set = new Set(dice);
    return picks.every((p) => set.has(p)) ? 34.56 : 0;
  }
  return 0;
}

export function evalFiveDMult(raw: string, digits: [number, number, number, number, number]): number {
  const sel = raw.startsWith('5D:') ? raw.slice(3) : raw;
  const parts = sel.split(':');
  if (parts.length !== 2) return 0;
  const [pos, pick] = parts;
  const sum = digits[0] + digits[1] + digits[2] + digits[3] + digits[4];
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
  return !Number.isNaN(n) && pick.trim() !== '' && n === val ? 9 : 0;
}

export function evalTrxMult(raw: string, number: number): number {
  const sel = raw.startsWith('TRX:') ? raw.slice(4) : raw;
  const colors = getColors(number);
  const size = number >= 5 ? 'Big' : 'Small';
  if (sel === 'Green') return number === 5 ? 1.5 : colors.includes('green') ? 2 : 0;
  if (sel === 'Red') return number === 0 ? 1.5 : colors.includes('red') ? 2 : 0;
  if (sel === 'Violet') return colors.includes('violet') ? 4.5 : 0;
  if (sel === 'Big') return size === 'Big' ? 2 : 0;
  if (sel === 'Small') return size === 'Small' ? 2 : 0;
  const n = Number(sel);
  return !Number.isNaN(n) && sel.trim() !== '' && n === number ? 9 : 0;
}

export interface ServerLotteryDraw {
  game: LotteryGameType;
  mode: LotteryInterval;
  period: string;
  dice?: [number, number, number];
  digits?: [number, number, number, number, number];
  sum?: number;
  parity?: 'Odd' | 'Even';
  number?: number;
  size: 'Big' | 'Small';
  colors?: ('green' | 'red' | 'violet')[];
  blockHeight?: number;
  blockTime?: string;
  hash?: string;
  timestamp: string;
}

export function generateHardLotteryDraw(
  game: LotteryGameType,
  mode: LotteryInterval,
  period: string,
  pendingBets: { selection: string; amount: number }[],
  randInt: (max: number) => number,
  forcedTrxNum?: number | null,
  forcedOverride?: LotteryOverrideEntry | null
): ServerLotteryDraw {
  const totalStake = pendingBets.reduce((s, b) => s + Number(b.amount || 0), 0);
  const ts = new Date();

  if (game === 'k3') {
    let bestDice: [number, number, number] = [randInt(6) + 1, randInt(6) + 1, randInt(6) + 1];
    if (forcedOverride?.dice && forcedOverride.dice.length === 3) {
      bestDice = forcedOverride.dice.map((d) => Math.max(1, Math.min(6, Math.floor(d)))) as [number, number, number];
    } else if (pendingBets.length > 0) {
      let bestPayout = Infinity;
      const controlled: [number, number, number][] = [];
      for (let i = 0; i < 40; i++) {
        const cand: [number, number, number] = [randInt(6) + 1, randInt(6) + 1, randInt(6) + 1];
        let p = 0;
        for (const b of pendingBets) p += netPayout(Number(b.amount), evalK3Mult(b.selection, cand));
        if (p < bestPayout) {
          bestPayout = p;
          bestDice = cand;
        }
        if (p <= totalStake * 1.15) controlled.push(cand);
      }
      if (randInt(100) >= 88 && controlled.length > 0) {
        bestDice = controlled[randInt(controlled.length)];
      }
    }
    const sum = bestDice[0] + bestDice[1] + bestDice[2];
    return {
      game: 'k3',
      mode,
      period,
      dice: bestDice,
      sum,
      size: sum >= 11 ? 'Big' : 'Small',
      parity: sum % 2 === 0 ? 'Even' : 'Odd',
      timestamp: ts.toLocaleTimeString(),
    };
  }

  if (game === '5d') {
    let bestDigits: [number, number, number, number, number] = [
      randInt(10), randInt(10), randInt(10), randInt(10), randInt(10),
    ];
    if (forcedOverride?.digits && forcedOverride.digits.length === 5) {
      bestDigits = forcedOverride.digits.map((d) => Math.max(0, Math.min(9, Math.floor(d)))) as [
        number, number, number, number, number
      ];
    } else if (pendingBets.length > 0) {
      let bestPayout = Infinity;
      const controlled: [number, number, number, number, number][] = [];
      for (let i = 0; i < 40; i++) {
        const cand: [number, number, number, number, number] = [
          randInt(10), randInt(10), randInt(10), randInt(10), randInt(10),
        ];
        let p = 0;
        for (const b of pendingBets) p += netPayout(Number(b.amount), evalFiveDMult(b.selection, cand));
        if (p < bestPayout) {
          bestPayout = p;
          bestDigits = cand;
        }
        if (p <= totalStake * 1.15) controlled.push(cand);
      }
      if (randInt(100) >= 88 && controlled.length > 0) {
        bestDigits = controlled[randInt(controlled.length)];
      }
    }
    const sum = bestDigits[0] + bestDigits[1] + bestDigits[2] + bestDigits[3] + bestDigits[4];
    return {
      game: '5d',
      mode,
      period,
      digits: bestDigits,
      sum,
      size: sum >= 23 ? 'Big' : 'Small',
      parity: sum % 2 === 0 ? 'Even' : 'Odd',
      timestamp: ts.toLocaleTimeString(),
    };
  }

  // TRX WinGo
  const explicitTrx =
    typeof forcedOverride?.number === 'number'
      ? Math.max(0, Math.min(9, Math.floor(forcedOverride.number)))
      : typeof forcedTrxNum === 'number'
      ? Math.max(0, Math.min(9, Math.floor(forcedTrxNum)))
      : null;
  let chosen = explicitTrx !== null ? explicitTrx : randInt(10);
  if (explicitTrx === null && pendingBets.length > 0) {
    const scored: { num: number; payout: number }[] = [];
    for (let n = 0; n <= 9; n++) {
      let p = 0;
      for (const b of pendingBets) p += netPayout(Number(b.amount), evalTrxMult(b.selection, n));
      scored.push({ num: n, payout: Number(p.toFixed(2)) });
    }
    const minP = Math.min(...scored.map((s) => s.payout));
    const low = scored.filter((s) => s.payout === minP);
    if (randInt(100) >= 88) {
      const ctrl = scored.filter((s) => s.payout <= totalStake * 1.15);
      chosen = ctrl.length > 0 ? ctrl[randInt(ctrl.length)].num : low[randInt(low.length)].num;
    } else {
      chosen = low[randInt(low.length)].num;
    }
  }
  const seed = Array.from(period).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const blockHeight = 68000000 + (seed % 2900000);
  const hexChars = '0123456789abcdef';
  let prefix = '';
  let h = seed;
  for (let i = 0; i < 4; i++) {
    h = (h * 1103515245 + 12345) >>> 0;
    prefix += hexChars[h % 16];
  }
  const blockTime = `${String(ts.getHours()).padStart(2, '0')}:${String(ts.getMinutes()).padStart(2, '0')}:${String(ts.getSeconds()).padStart(2, '0')}`;
  return {
    game: 'trx',
    mode,
    period,
    number: chosen,
    digits: [randInt(10), randInt(10), randInt(10), randInt(10), chosen],
    size: chosen >= 5 ? 'Big' : 'Small',
    colors: getColors(chosen),
    blockHeight,
    blockTime,
    hash: `000...${prefix}${chosen}`,
    timestamp: ts.toLocaleTimeString(),
  };
}

export function evaluateServerLotterySettlement(
  draw: ServerLotteryDraw,
  selection: string,
  amount: number
): { payout: number; fee: number } {
  let mult = 0;
  if (draw.game === 'k3' && draw.dice && selection.startsWith('K3:')) {
    mult = evalK3Mult(selection, draw.dice);
  } else if (draw.game === '5d' && draw.digits && selection.startsWith('5D:')) {
    mult = evalFiveDMult(selection, draw.digits);
  } else if (draw.game === 'trx' && typeof draw.number === 'number' && selection.startsWith('TRX:')) {
    mult = evalTrxMult(selection, draw.number);
  }
  return {
    payout: netPayout(amount, mult),
    fee: winFee(amount, mult),
  };
}
