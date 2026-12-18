export type SuperAceSymbol =
  | 'A'
  | 'K'
  | 'Q'
  | 'J'
  | 'spade'
  | 'heart'
  | 'diamond'
  | 'club'
  | 'wild'
  | 'scatter';

export interface SuperAceCell {
  id: string;
  symbol: SuperAceSymbol;
  isGold: boolean;
  isWildFromGold?: boolean;
  isWinning?: boolean;
}

export interface SuperAceWinResult {
  totalBaseWin: number;
  winningCoords: Set<string>; // `${col}-${row}`
  matchedSymbols: SuperAceSymbol[];
}

export const SUPER_ACE_BET_OPTIONS = [0.5, 1, 2, 5, 10, 20, 50, 100, 200];

export const NORMAL_MULTIPLIERS = [1, 2, 3, 5] as const;
export const FREE_SPIN_MULTIPLIERS = [2, 4, 6, 10] as const;

// Paytable multipliers (in bet fraction for 3, 4, 5 of a kind across 1024 ways)
export const SUPER_ACE_PAYTABLE: Record<
  Exclude<SuperAceSymbol, 'wild' | 'scatter'>,
  [number, number, number]
> = {
  A: [0.5, 1.5, 2.5],
  K: [0.4, 1.2, 2.0],
  Q: [0.3, 0.9, 1.5],
  J: [0.2, 0.6, 1.0],
  spade: [0.15, 0.4, 0.8],
  heart: [0.15, 0.4, 0.8],
  diamond: [0.1, 0.3, 0.5],
  club: [0.1, 0.25, 0.4],
};

const REGULAR_SYMBOLS: Exclude<SuperAceSymbol, 'wild' | 'scatter'>[] = [
  'A',
  'K',
  'Q',
  'J',
  'spade',
  'heart',
  'diamond',
  'club',
];

// Weighted distribution tuned for realistic JILI Super Ace volatility
const WEIGHTED_POOL: { symbol: SuperAceSymbol; weight: number }[] = [
  { symbol: 'club', weight: 19 },
  { symbol: 'diamond', weight: 18 },
  { symbol: 'heart', weight: 16 },
  { symbol: 'spade', weight: 16 },
  { symbol: 'J', weight: 11 },
  { symbol: 'Q', weight: 9 },
  { symbol: 'K', weight: 6 },
  { symbol: 'A', weight: 4.5 },
  { symbol: 'scatter', weight: 2.2 },
];

const TOTAL_WEIGHT = WEIGHTED_POOL.reduce((sum, item) => sum + item.weight, 0);

let cellSeq = 1;
function nextCellId(): string {
  cellSeq += 1;
  return `sa-cell-${Date.now()}-${cellSeq}`;
}

export function pickRandomSymbol(col: number, allowScatter = true, allowWild = false): SuperAceCell {
  if (allowWild && col >= 1 && col <= 3 && Math.random() < 0.04) {
    return {
      id: nextCellId(),
      symbol: 'wild',
      isGold: false,
    };
  }

  let picked: SuperAceSymbol = 'club';
  for (let attempt = 0; attempt < 4; attempt++) {
    let roll = Math.random() * TOTAL_WEIGHT;
    for (const entry of WEIGHTED_POOL) {
      roll -= entry.weight;
      if (roll <= 0) {
        picked = entry.symbol;
        break;
      }
    }
    if (picked !== 'scatter' || allowScatter) break;
  }

  if (picked === 'scatter' && !allowScatter) {
    picked = REGULAR_SYMBOLS[Math.floor(Math.random() * REGULAR_SYMBOLS.length)];
  }

  // Golden cards appear on reels 2, 3, 4 (indices 1, 2, 3) on non-scatter symbols
  const canBeGold = col >= 1 && col <= 3 && picked !== 'scatter' && picked !== 'wild';
  const isGold = canBeGold && Math.random() < 0.22;

  return {
    id: nextCellId(),
    symbol: picked,
    isGold,
  };
}

// Initial showcase board matching exact attached design
export function createShowcaseBoard(): SuperAceCell[][] {
  const columns: { symbol: SuperAceSymbol; isGold?: boolean }[][] = [
    [
      { symbol: 'A' },
      { symbol: 'K' },
      { symbol: 'Q' },
      { symbol: 'J' },
    ],
    [
      { symbol: 'club' },
      { symbol: 'J' },
      { symbol: 'J' },
      { symbol: 'club' },
    ],
    [
      { symbol: 'diamond', isGold: true },
      { symbol: 'club' },
      { symbol: 'club' },
      { symbol: 'A', isGold: true },
    ],
    [
      { symbol: 'diamond' },
      { symbol: 'K' },
      { symbol: 'heart' },
      { symbol: 'diamond' },
    ],
    [
      { symbol: 'scatter' },
      { symbol: 'J' },
      { symbol: 'diamond' },
      { symbol: 'diamond' },
    ],
  ];

  return columns.map((col) =>
    col.map((item) => ({
      id: nextCellId(),
      symbol: item.symbol,
      isGold: Boolean(item.isGold),
    }))
  );
}

export function generateSpinBoard(forceFreeBonus = false): SuperAceCell[][] {
  // 5 columns (reels), 4 rows each
  const board: SuperAceCell[][] = Array.from({ length: 5 }, (_, col) => {
    let scatterInCol = false;
    return Array.from({ length: 4 }, () => {
      const cell = pickRandomSymbol(col, !scatterInCol, false);
      if (cell.symbol === 'scatter') scatterInCol = true;
      return cell;
    });
  });

  if (forceFreeBonus) {
    // Guarantee 3 scatters on reels 1, 3, 5 for Buy Bonus activation
    [0, 2, 4].forEach((col) => {
      const r = Math.floor(Math.random() * 4);
      board[col][r] = {
        id: nextCellId(),
        symbol: 'scatter',
        isGold: false,
      };
    });
  }

  return board;
}

export function countScatters(board: SuperAceCell[][]): number {
  let count = 0;
  for (let c = 0; c < 5; c++) {
    for (let r = 0; r < 4; r++) {
      if (board[c][r]?.symbol === 'scatter') count += 1;
    }
  }
  return count;
}

export function evaluateSuperAceWays(board: SuperAceCell[][], betAmount: number): SuperAceWinResult {
  const winningCoords = new Set<string>();
  const matchedSymbols: SuperAceSymbol[] = [];
  let totalBaseWin = 0;

  // Evaluate each regular symbol left-to-right starting from reel 0
  for (const sym of REGULAR_SYMBOLS) {
    const countsPerReel: number[] = [];
    const coordsPerReel: string[][] = [];

    for (let col = 0; col < 5; col++) {
      const matchingRows: string[] = [];
      for (let row = 0; row < 4; row++) {
        const cell = board[col][row];
        if (!cell) continue;
        if (cell.symbol === sym || cell.symbol === 'wild') {
          matchingRows.push(`${col}-${row}`);
        }
      }
      if (matchingRows.length === 0) break;
      countsPerReel.push(matchingRows.length);
      coordsPerReel.push(matchingRows);
    }

    if (countsPerReel.length >= 3) {
      const ways = countsPerReel.reduce((acc, n) => acc * n, 1);
      const payIndex = countsPerReel.length - 3; // 0 => 3 reels, 1 => 4 reels, 2 => 5 reels
      const unitPay = SUPER_ACE_PAYTABLE[sym][payIndex] ?? 0;
      const win = Number((unitPay * ways * betAmount).toFixed(2));
      if (win > 0) {
        totalBaseWin += win;
        matchedSymbols.push(sym);
        coordsPerReel.forEach((colCoords) => {
          colCoords.forEach((coord) => winningCoords.add(coord));
        });
      }
    }
  }

  return {
    totalBaseWin: Number(totalBaseWin.toFixed(2)),
    winningCoords,
    matchedSymbols,
  };
}

export function cascadeSuperAceBoard(
  board: SuperAceCell[][],
  winningCoords: Set<string>
): SuperAceCell[][] {
  return board.map((colCells, colIdx) => {
    const survivors: SuperAceCell[] = [];

    for (let rowIdx = 0; rowIdx < colCells.length; rowIdx++) {
      const coord = `${colIdx}-${rowIdx}`;
      const cell = colCells[rowIdx];
      if (winningCoords.has(coord)) {
        // Golden Card turns into WILD in the same place!
        if (cell.isGold) {
          survivors.push({
            id: nextCellId(),
            symbol: 'wild',
            isGold: false,
            isWildFromGold: true,
          });
        }
        // Regular winning cards disappear
      } else {
        survivors.push({ ...cell, isWinning: false, isWildFromGold: false });
      }
    }

    // Drop down & fill missing slots at top of reel
    const missing = 4 - survivors.length;
    const hasScatter = survivors.some((s) => s.symbol === 'scatter');
    const newTop: SuperAceCell[] = Array.from({ length: missing }, () =>
      pickRandomSymbol(colIdx, !hasScatter, false)
    );

    return [...newTop, ...survivors];
  });
}

// =====================================================================
// Hard & Tough JILI-Style 10-Spin Pacing Engine (Anti-Profit Control)
// =====================================================================

export interface SuperAcePacingState {
  totalSpins: number;
  cycleIndex: number; // 0..9 within each 10-spin cycle
  completedCycles: number;
  anchorBalance: number | null;
  peakAllowedOverAnchor: number; // Hard ceiling above anchorBalance
  freeBonusBudget: number; // Remaining payout budget during Free Spins
}

export function createInitialPacingState(): SuperAcePacingState {
  return {
    totalSpins: 0,
    cycleIndex: 0,
    completedCycles: 0,
    anchorBalance: null,
    peakAllowedOverAnchor: 0,
    freeBonusBudget: 0,
  };
}

export interface PlannedSpinOutcome {
  board: SuperAceCell[][];
  targetWin: number;
  hardCapWin: number;
  allowFreeTrigger: boolean;
  nextPacing: SuperAcePacingState;
}

const SAFE_BREAK_SUITS: Exclude<SuperAceSymbol, 'wild' | 'scatter'>[] = [
  'club',
  'diamond',
  'heart',
  'spade',
  'J',
  'Q',
  'K',
  'A',
];

function breakAllWinsOnBoard(board: SuperAceCell[][], betAmount: number): SuperAceCell[][] {
  const copy = board.map((col) => col.map((c) => ({ ...c })));
  for (let guard = 0; guard < 16; guard++) {
    const res = evaluateSuperAceWays(copy, betAmount);
    if (res.totalBaseWin === 0) break;
    // Break any winning symbol in column 2 (index 2) with a symbol absent from col 0 or col 1
    const col0Set = new Set(copy[0].map((c) => c.symbol));
    const col1Set = new Set(copy[1].map((c) => c.symbol));
    const nonMatching = SAFE_BREAK_SUITS.filter((s) => !col0Set.has(s) || !col1Set.has(s));
    const filler = nonMatching.length > 0 ? nonMatching : SAFE_BREAK_SUITS;
    for (let row = 0; row < 4; row++) {
      if (res.winningCoords.has(`2-${row}`)) {
        const pick = filler[(row + guard) % filler.length];
        copy[2][row] = {
          id: nextCellId(),
          symbol: pick,
          isGold: Math.random() < 0.2,
        };
      }
    }
  }
  return copy;
}

function generateNearMissLossBoard(betAmount: number): SuperAceCell[][] {
  let candidate = generateSpinBoard(false);
  // Keep scatters strictly < 3 on non-bonus dead spins
  let scatterSeen = 0;
  for (let c = 0; c < 5; c++) {
    for (let r = 0; r < 4; r++) {
      if (candidate[c][r].symbol === 'scatter') {
        scatterSeen += 1;
        if (scatterSeen > 2) {
          candidate[c][r] = {
            id: nextCellId(),
            symbol: SAFE_BREAK_SUITS[(c + r) % SAFE_BREAK_SUITS.length],
            isGold: false,
          };
        }
      }
    }
  }

  // Occasional exciting near-miss tease on reels 1 & 2 (broken on reel 3)
  if (Math.random() < 0.45) {
    const teaseSym: Exclude<SuperAceSymbol, 'wild' | 'scatter'> =
      Math.random() < 0.4 ? 'A' : Math.random() < 0.7 ? 'K' : 'Q';
    const r0 = Math.floor(Math.random() * 4);
    const r1 = Math.floor(Math.random() * 4);
    candidate[0][r0] = { id: nextCellId(), symbol: teaseSym, isGold: false };
    candidate[1][r1] = { id: nextCellId(), symbol: teaseSym, isGold: Math.random() < 0.45 };
    for (let r = 0; r < 4; r++) {
      if (candidate[2][r].symbol === teaseSym || candidate[2][r].symbol === 'wild') {
        candidate[2][r] = {
          id: nextCellId(),
          symbol: teaseSym === 'A' ? 'diamond' : 'club',
          isGold: Math.random() < 0.25,
        };
      }
    }
  }

  // Guarantee zero base win
  for (let attempt = 0; attempt < 25; attempt++) {
    if (evaluateSuperAceWays(candidate, betAmount).totalBaseWin === 0) {
      return candidate;
    }
    candidate = breakAllWinsOnBoard(candidate, betAmount);
  }
  return breakAllWinsOnBoard(candidate, betAmount);
}

/**
 * Constructs a realistic 5x4 winning board whose natural 1024-ways base win
 * matches `targetWin` closely without exceeding `hardCapWin`.
 */
function generateTargetedWinBoard(
  betAmount: number,
  targetWin: number,
  hardCapWin: number
): SuperAceCell[][] {
  if (targetWin <= 0 || hardCapWin <= 0) {
    return generateNearMissLossBoard(betAmount);
  }

  // Start from a clean zero-win loss board so only our controlled match pays
  const base = generateNearMissLossBoard(betAmount);
  const desiredMult = Math.min(hardCapWin, targetWin) / Math.max(0.01, betAmount);

  // Pick symbol + reel length + ways whose unitPay * ways sits closest to desiredMult
  let bestChoice: {
    sym: Exclude<SuperAceSymbol, 'wild' | 'scatter'>;
    reels: number;
    counts: [number, number, number, number, number];
    estWin: number;
  } | null = null;
  let bestDiff = Number.POSITIVE_INFINITY;

  const comboOptions: [number, number, number][] = [
    [1, 1, 1],
    [2, 1, 1],
    [1, 2, 1],
    [1, 1, 2],
    [2, 2, 1],
    [2, 1, 2],
    [1, 2, 2],
    [3, 1, 1],
    [2, 2, 2],
    [3, 2, 1],
    [3, 2, 2],
  ];

  for (const sym of REGULAR_SYMBOLS) {
    const pay = SUPER_ACE_PAYTABLE[sym];
    for (const [c0, c1, c2] of comboOptions) {
      // 3-reel ways
      const ways3 = c0 * c1 * c2;
      const win3 = Number((pay[0] * ways3 * betAmount).toFixed(2));
      if (win3 <= hardCapWin && win3 > 0) {
        const diff = Math.abs(win3 - targetWin);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestChoice = { sym, reels: 3, counts: [c0, c1, c2, 0, 0], estWin: win3 };
        }
      }

      // 4-reel ways
      for (const c3 of [1, 2]) {
        const ways4 = ways3 * c3;
        const win4 = Number((pay[1] * ways4 * betAmount).toFixed(2));
        if (win4 <= hardCapWin && win4 > 0) {
          const diff = Math.abs(win4 - targetWin);
          if (diff < bestDiff) {
            bestDiff = diff;
            bestChoice = { sym, reels: 4, counts: [c0, c1, c2, c3, 0], estWin: win4 };
          }
        }
      }
    }

    // 5-reel option if desiredMult is large enough
    if (desiredMult >= pay[2]) {
      for (const [c0, c1, c2] of [
        [1, 1, 1],
        [2, 1, 1],
        [2, 2, 1],
      ] as [number, number, number][]) {
        const win5 = Number((pay[2] * c0 * c1 * c2 * betAmount).toFixed(2));
        if (win5 <= hardCapWin && win5 > 0) {
          const diff = Math.abs(win5 - targetWin);
          if (diff < bestDiff) {
            bestDiff = diff;
            bestChoice = { sym, reels: 5, counts: [c0, c1, c2, 1, 1], estWin: win5 };
          }
        }
      }
    }
  }

  if (!bestChoice) {
    return generateNearMissLossBoard(betAmount);
  }

  // Paint a clean non-matching canvas first so stray symbols don't accidentally add extra wins
  const distractors = SAFE_BREAK_SUITS.filter((s) => s !== bestChoice!.sym);
  for (let col = 0; col < 5; col++) {
    for (let row = 0; row < 4; row++) {
      // Alternate distractor suits across columns so no accidental 3-in-a-row exists
      const dIdx = (col * 2 + row) % distractors.length;
      const picked =
        col === 2 && distractors[dIdx] === base[0][0]?.symbol
          ? distractors[(dIdx + 1) % distractors.length]
          : distractors[dIdx];
      base[col][row] = {
        id: nextCellId(),
        symbol: picked,
        isGold: col >= 1 && col <= 3 && Math.random() < 0.24,
      };
    }
  }

  // Guarantee zero accidental matches from column 2
  const cleaned = breakAllWinsOnBoard(base, betAmount);

  // Place our exact winning symbol on reels 0..(reels-1)
  for (let col = 0; col < bestChoice.reels; col++) {
    const needed = bestChoice.counts[col];
    const rowPool = [0, 1, 2, 3].sort(() => Math.random() - 0.5).slice(0, needed);
    rowPool.forEach((rowIdx, idx) => {
      cleaned[col][rowIdx] = {
        id: nextCellId(),
        symbol: bestChoice!.sym,
        // Occasional golden card inside reels 2-4 so it flips into WILD during cascade!
        isGold: col >= 1 && col <= 3 && idx === 0 && Math.random() < 0.55,
      };
    });
  }

  // Verify final win obeys hard cap strictly
  const verified = evaluateSuperAceWays(cleaned, betAmount);
  if (verified.totalBaseWin <= 0 || verified.totalBaseWin > hardCapWin * 1.05) {
    return generateNearMissLossBoard(betAmount);
  }
  return cleaned;
}

/**
 * Generates a strictly capped replacement cascade board so follow-up drops
 * never accidentally spike past the user's remaining spin cap.
 */
export function cascadeSuperAceBoardControlled(
  board: SuperAceCell[][],
  winningCoords: Set<string>,
  betAmount: number,
  remainingWinBudget: number
): SuperAceCell[][] {
  const next = cascadeSuperAceBoard(board, winningCoords);
  if (remainingWinBudget <= 0) {
    return breakAllWinsOnBoard(next, betAmount);
  }
  const followUp = evaluateSuperAceWays(next, betAmount);
  if (followUp.totalBaseWin > remainingWinBudget) {
    return breakAllWinsOnBoard(next, betAmount);
  }
  return next;
}

/**
 * Implements the exact requested tough 10-spin JILI Super Ace pacing:
 *  - Spins 1–2: slight balance bump above starting anchor (teaser wins)
 *  - Spins 3–5: 3 empty/loss spins (faka)
 *  - Spin 6: recovery win back near previous baseline (no runaway profit)
 *  - Spins 7–9: 3 loss spins
 *  - Spin 10: recovery win near tightened baseline, then drains slightly each cycle
 */
export function planNextSuperAceSpin(params: {
  pacing: SuperAcePacingState;
  bet: number;
  balanceBeforeSpin: number;
  isBuyBonus: boolean;
  isUsingFreeSpin: boolean;
}): PlannedSpinOutcome {
  const { pacing, bet, balanceBeforeSpin, isBuyBonus, isUsingFreeSpin } = params;
  const cost = isBuyBonus ? Number((bet * 50).toFixed(2)) : isUsingFreeSpin ? 0 : bet;
  const balanceAfterDebit = Math.max(0, Number((balanceBeforeSpin - cost).toFixed(2)));

  // Establish session anchor balance on first spin
  const anchor = pacing.anchorBalance !== null ? pacing.anchorBalance : balanceBeforeSpin;
  const nextState: SuperAcePacingState = {
    ...pacing,
    anchorBalance: anchor,
  };

  // --- Buy Bonus activation spin (50x cost) ---
  if (isBuyBonus) {
    // Hard house edge: 10 free games pay ~16x–36x bet total on a 50x buy cost (rarely near break-even)
    const totalFreeBudget = Number(
      (bet * (16 + Math.random() * 19 + (Math.random() < 0.08 ? 10 : 0))).toFixed(2)
    );
    nextState.freeBonusBudget = totalFreeBudget;
    nextState.totalSpins += 1;

    const triggerBoard = generateSpinBoard(true);
    // Avoid massive extra base hit on the trigger spin itself
    const cleanedTrigger = breakAllWinsOnBoard(triggerBoard, bet);
    return {
      board: cleanedTrigger,
      targetWin: 0,
      hardCapWin: 0,
      allowFreeTrigger: true,
      nextPacing: nextState,
    };
  }

  // --- Free Spin inside Bonus Round ---
  if (isUsingFreeSpin) {
    nextState.totalSpins += 1;
    const budget = Math.max(0, nextState.freeBonusBudget);
    const shouldWin = budget >= bet * 0.6 && Math.random() < 0.42;
    if (!shouldWin) {
      return {
        board: generateNearMissLossBoard(bet),
        targetWin: 0,
        hardCapWin: 0,
        allowFreeTrigger: false,
        nextPacing: nextState,
      };
    }
    const targetWin = Math.min(budget, Number((bet * (0.8 + Math.random() * 3.4)).toFixed(2)));
    const hardCapWin = Math.min(budget, Number((targetWin * 1.15).toFixed(2)));
    nextState.freeBonusBudget = Math.max(0, Number((budget - targetWin).toFixed(2)));
    return {
      board: generateTargetedWinBoard(bet, targetWin, hardCapWin),
      targetWin,
      hardCapWin,
      allowFreeTrigger: false,
      nextPacing: nextState,
    };
  }

  // --- Regular Paid Spin: 10-Spin Hard Grind Cycle ---
  const stepInCycle = nextState.cycleIndex; // 0..9
  const cycleDrain = Number((nextState.completedCycles * bet * 1.15).toFixed(2));
  const baseline = Math.max(bet, Number((anchor - cycleDrain).toFixed(2)));

  nextState.totalSpins += 1;
  nextState.cycleIndex = (stepInCycle + 1) % 10;
  if (nextState.cycleIndex === 0) {
    nextState.completedCycles += 1;
  }

  // Spin 1 (index 0): small teaser win so balance rises slightly right away
  if (stepInCycle === 0) {
    const teaseGain = bet * (0.3 + Math.random() * 0.35);
    const targetWin = Number((bet + teaseGain).toFixed(2));
    const hardCapWin = Number((bet + bet * 0.75).toFixed(2));
    return {
      board: generateTargetedWinBoard(bet, targetWin, hardCapWin),
      targetWin,
      hardCapWin,
      allowFreeTrigger: false,
      nextPacing: nextState,
    };
  }

  // Spin 2 (index 1): second modest win -> balance slightly above initial anchor!
  if (stepInCycle === 1) {
    const targetBalance = baseline + bet * (0.6 + Math.random() * 0.55);
    const neededWin = Math.max(bet * 0.85, Number((targetBalance - balanceAfterDebit).toFixed(2)));
    const hardCapWin = Number(Math.min(bet * 2.1, neededWin * 1.12).toFixed(2));
    return {
      board: generateTargetedWinBoard(bet, Math.min(neededWin, hardCapWin), hardCapWin),
      targetWin: Math.min(neededWin, hardCapWin),
      hardCapWin,
      allowFreeTrigger: false,
      nextPacing: nextState,
    };
  }

  // Spins 3, 4, 5 (indices 2, 3, 4): 3 empty/dead spins (faka jabe)
  if (stepInCycle >= 2 && stepInCycle <= 4) {
    return {
      board: generateNearMissLossBoard(bet),
      targetWin: 0,
      hardCapWin: 0,
      allowFreeTrigger: false,
      nextPacing: nextState,
    };
  }

  // Spin 6 (index 5): recovery win back near prior baseline (no profit!)
  if (stepInCycle === 5) {
    const targetBalance = Math.max(balanceAfterDebit + bet * 0.5, baseline - bet * (0.15 + Math.random() * 0.35));
    const neededWin = Number(Math.max(bet * 1.2, targetBalance - balanceAfterDebit).toFixed(2));
    // Strictly prevent rising noticeably above baseline
    const hardCapWin = Number(Math.max(bet * 1.2, baseline - balanceAfterDebit + bet * 0.1).toFixed(2));
    const clampedTarget = Math.min(neededWin, hardCapWin);
    return {
      board: generateTargetedWinBoard(bet, clampedTarget, hardCapWin),
      targetWin: clampedTarget,
      hardCapWin,
      allowFreeTrigger: false,
      nextPacing: nextState,
    };
  }

  // Spins 7, 8, 9 (indices 6, 7, 8): 3 loss spins
  if (stepInCycle >= 6 && stepInCycle <= 8) {
    return {
      board: generateNearMissLossBoard(bet),
      targetWin: 0,
      hardCapWin: 0,
      allowFreeTrigger: false,
      nextPacing: nextState,
    };
  }

  // Spin 10 (index 9): 4th spin recovery win near tightened baseline (gradual house drain)
  const nextTightBaseline = Math.max(bet, Number((baseline - bet * (0.85 + Math.random() * 0.65)).toFixed(2)));
  const neededWin = Number(Math.max(bet * 1.1, nextTightBaseline - balanceAfterDebit).toFixed(2));
  const hardCapWin = Number(Math.max(bet * 1.1, baseline - balanceAfterDebit - bet * 0.35).toFixed(2));
  const safeTarget = Math.min(neededWin, Math.max(bet * 0.9, hardCapWin));

  return {
    board: generateTargetedWinBoard(bet, safeTarget, Math.max(safeTarget, hardCapWin)),
    targetWin: safeTarget,
    hardCapWin: Math.max(safeTarget, hardCapWin),
    allowFreeTrigger: false,
    nextPacing: nextState,
  };
}

