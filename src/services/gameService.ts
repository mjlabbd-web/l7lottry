import { WinGoMode, WinGoResult } from '../types/platform';

export const MODE_DURATION_SECONDS: Record<WinGoMode, number> = {
  [WinGoMode.SEC_30]: 30,
  [WinGoMode.MIN_1]: 60,
  [WinGoMode.MIN_3]: 180,
  [WinGoMode.MIN_5]: 300,
};

export const MODE_LABELS: Record<WinGoMode, string> = {
  [WinGoMode.SEC_30]: 'WinGo 30Sec',
  [WinGoMode.MIN_1]: 'WinGo 1Min',
  [WinGoMode.MIN_3]: 'WinGo 3Min',
  [WinGoMode.MIN_5]: 'WinGo 5Min',
};

export function getColorsForNumber(num: number): ('green' | 'red' | 'violet')[] {
  if (num === 0) return ['red', 'violet'];
  if (num === 5) return ['green', 'violet'];
  if ([1, 3, 7, 9].includes(num)) return ['green'];
  return ['red'];
}

export function getSizeForNumber(num: number): 'Big' | 'Small' {
  return num >= 5 ? 'Big' : 'Small';
}

const DHAKA_OFFSET_MS = 6 * 3600 * 1000;
let serverClockOffsetMs = 0;

export function syncServerClock(serverTimeMs: number): void {
  if (!Number.isFinite(serverTimeMs) || serverTimeMs <= 0) return;
  serverClockOffsetMs = serverTimeMs - Date.now();
}

export function getSyncedNowMs(): number {
  return Date.now() + serverClockOffsetMs;
}

function getModeCode(mode: WinGoMode): string {
  return mode === WinGoMode.SEC_30
    ? '10'
    : mode === WinGoMode.MIN_1
    ? '20'
    : mode === WinGoMode.MIN_3
    ? '30'
    : '40';
}

export function getPeriodId(mode: WinGoMode, offset = 0): string {
  const duration = MODE_DURATION_SECONDS[mode];
  const durationMs = duration * 1000;
  const baseSlotStartMs =
    Math.floor((getSyncedNowMs() + DHAKA_OFFSET_MS) / durationMs) * durationMs;
  const target = new Date(baseSlotStartMs + offset * durationMs);
  const datePart = `${target.getUTCFullYear()}${String(target.getUTCMonth() + 1).padStart(
    2,
    '0'
  )}${String(target.getUTCDate()).padStart(2, '0')}`;
  const secondsToday =
    target.getUTCHours() * 3600 + target.getUTCMinutes() * 60 + target.getUTCSeconds();
  const slot = Math.floor(secondsToday / duration) + 51800;
  return `${datePart}${getModeCode(mode)}${String(slot).padStart(7, '0')}`;
}

export function getRemainingSeconds(mode: WinGoMode): number {
  const duration = MODE_DURATION_SECONDS[mode];
  const dhakaSec = Math.floor((getSyncedNowMs() + DHAKA_OFFSET_MS) / 1000);
  const rem = duration - (dhakaSec % duration);
  return rem === 0 ? duration : rem;
}

function deterministicDigit(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 10;
}

/**
 * Cryptographically strong unbiased random integer in [0, maxExclusive)
 * using Web Crypto API (equivalent to international CSPRNG draws).
 */
function cryptoRandomInt(maxExclusive: number): number {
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

/**
 * Always returns the exact consecutive serial history immediately preceding
 * the current active period (`offset = -1` down to `offset = -count`).
 * Real server draw results always take precedence; stray future/wrong-date
 * periods are excluded and any skipped slot is filled deterministically so
 * period numbers never miss or jump out of order.
 */
export function buildSerialWinGoHistory(
  mode: WinGoMode,
  serverList: WinGoResult[] = [],
  existingList: WinGoResult[] = [],
  count = 50,
  options?: { deferLatestMissing?: boolean }
): WinGoResult[] {
  const byPeriod = new Map<string, WinGoResult>();
  for (const r of existingList) {
    if (r?.period) byPeriod.set(r.period, r);
  }
  for (const r of serverList) {
    if (r?.period) byPeriod.set(r.period, r);
  }

  const out: WinGoResult[] = [];
  const durationMs = MODE_DURATION_SECONDS[mode] * 1000;
  const nowSyncedMs = getSyncedNowMs();
  const deferLatest = Boolean(options?.deferLatestMissing);
  const startOffset = 1;
  const maxOffset = deferLatest && !byPeriod.has(getPeriodId(mode, -1)) ? count + 1 : count;

  for (let i = startOffset; i <= maxOffset; i++) {
    const period = getPeriodId(mode, -i);
    const match = byPeriod.get(period);
    if (match) {
      out.push(match);
    } else if (deferLatest && i === 1) {
      // Never flash a synthetic placeholder number for the brand-new just-ended period;
      // wait cleanly for the authoritative server/admin draw result.
      continue;
    } else {
      const num = deterministicDigit(`${mode}:${period}`);
      out.push({
        period,
        number: num,
        size: getSizeForNumber(num),
        colors: getColorsForNumber(num),
        timestamp: new Date(nowSyncedMs - i * durationMs).toLocaleTimeString(),
      });
    }
  }
  return out;
}

export function createInitialHistory(mode: WinGoMode): WinGoResult[] {
  return buildSerialWinGoHistory(mode, [], [], 50, { deferLatestMissing: true });
}

export function simulateDrawResult(period: string): WinGoResult {
  const num = cryptoRandomInt(10);
  return {
    period,
    number: num,
    size: getSizeForNumber(num),
    colors: getColorsForNumber(num),
    timestamp: new Date().toLocaleTimeString(),
  };
}

export function evaluateSelectionWin(selection: string, result: WinGoResult): number {
  if (selection === 'Green') {
    if (result.number === 5) return 1.5;
    if (result.colors.includes('green')) return 2;
    return 0;
  }
  if (selection === 'Red') {
    if (result.number === 0) return 1.5;
    if (result.colors.includes('red')) return 2;
    return 0;
  }
  if (selection === 'Violet') {
    return result.colors.includes('violet') ? 4.5 : 0;
  }
  if (selection === 'Big') {
    return result.size === 'Big' ? 2 : 0;
  }
  if (selection === 'Small') {
    return result.size === 'Small' ? 2 : 0;
  }
  const numGuess = Number(selection);
  if (!Number.isNaN(numGuess) && numGuess === result.number) {
    return 9;
  }
  return 0;
}

export const WINGO_WIN_FEE_RATE = 0.02;

export function calculateWinGoWinFee(amount: number, mult: number): number {
  if (mult <= 0 || amount <= 0) return 0;
  const gross = amount * mult;
  return Number((gross * WINGO_WIN_FEE_RATE).toFixed(2));
}

export function calculateWinGoNetPayout(amount: number, mult: number): number {
  if (mult <= 0 || amount <= 0) return 0;
  const gross = amount * mult;
  return Number((gross * (1 - WINGO_WIN_FEE_RATE)).toFixed(2));
}

