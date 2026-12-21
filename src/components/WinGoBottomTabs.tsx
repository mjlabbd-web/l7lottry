import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DemoBet, WinGoResult } from '../types/platform';
import { ModalSheet } from './ModalSheet';

interface WinGoBottomTabsProps {
  activeTab: 'history' | 'chart' | 'myhistory';
  history: WinGoResult[];
  bets: DemoBet[];
}

function getHistoryNumberStyle(num: number): string {
  if (num === 0) {
    return 'bg-gradient-to-b from-[#F64444] to-[#9B51E0] bg-clip-text text-transparent';
  }
  if (num === 5) {
    return 'bg-gradient-to-b from-[#16B964] to-[#9B51E0] bg-clip-text text-transparent';
  }
  if ([1, 3, 7, 9].includes(num)) return 'text-[#25C16F]';
  return 'text-[#FF5A5A]';
}

function getChartDotBg(num: number): string {
  if (num === 0) return 'bg-gradient-to-br from-[#F64444] to-[#9B51E0] text-white';
  if (num === 5) return 'bg-gradient-to-br from-[#16B964] to-[#9B51E0] text-white';
  if ([1, 3, 7, 9].includes(num)) return 'bg-[#16B964] text-white';
  return 'bg-[#F64444] text-white';
}

function getSelectionBadgeClass(selection: string): string {
  if (selection === 'Small') return 'bg-[#5CA0F2] text-[12px]';
  if (selection === 'Big') return 'bg-[#F59E2D] text-[12px]';
  if (selection === 'Green') return 'bg-[#16B964] text-[11px]';
  if (selection === 'Red') return 'bg-[#F64444] text-[12px]';
  if (selection === 'Violet') return 'bg-[#9B51E0] text-[11px]';
  const n = Number(selection);
  if (!Number.isNaN(n)) {
    if (n === 0) return 'bg-gradient-to-br from-[#F64444] to-[#9B51E0] text-lg font-black';
    if (n === 5) return 'bg-gradient-to-br from-[#16B964] to-[#9B51E0] text-lg font-black';
    if ([1, 3, 7, 9].includes(n)) return 'bg-[#16B964] text-lg font-black';
    return 'bg-[#F64444] text-lg font-black';
  }
  return 'bg-[#0284C7] text-[11px]';
}

export const WinGoBottomTabs: React.FC<WinGoBottomTabsProps> = ({
  activeTab,
  history,
  bets,
}) => {
  const [page, setPage] = useState(1);
  const [myPage, setMyPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(history.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const pagedHistory = useMemo(
    () => history.slice((safePage - 1) * pageSize, safePage * pageSize),
    [history, safePage]
  );

  const chartRows = useMemo(() => history.slice(0, 10), [history]);

  const allMyBets = bets;
  const myTotalPages = Math.max(1, Math.ceil(allMyBets.length / pageSize));
  const safeMyPage = Math.min(myPage, myTotalPages);
  const pagedMyHistory = useMemo(
    () => allMyBets.slice((safeMyPage - 1) * pageSize, safeMyPage * pageSize),
    [allMyBets, safeMyPage]
  );

  const digitStats = useMemo(() => {
    const digits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    return digits.map((d) => {
      const firstHit = history.findIndex((r) => r.number === d);
      const missing = firstHit === -1 ? history.length : firstHit;
      const freq = history.filter((r) => r.number === d).length;
      const avgMissing = freq > 0 ? Math.max(1, Math.round((history.length - freq) / freq)) : history.length;

      let maxConsec = 0;
      let cur = 0;
      for (const r of history) {
        if (r.number === d) {
          cur += 1;
          if (cur > maxConsec) maxConsec = cur;
        } else {
          cur = 0;
        }
      }

      return { d, missing, avgMissing, freq, maxConsec };
    });
  }, [history]);

  if (activeTab === 'history') {
    return (
      <div className="space-y-3">
        <div className="rounded-2xl bg-white overflow-hidden shadow-sm border border-slate-200">
          <div className="coral-gradient grid grid-cols-12 px-3 py-3 text-white text-xs font-bold">
            <div className="col-span-5">Period</div>
            <div className="col-span-2 text-center">Number</div>
            <div className="col-span-3 text-center">Big Small</div>
            <div className="col-span-2 text-center">Color</div>
          </div>

          <div className="divide-y divide-slate-100">
            {pagedHistory.map((row) => (
              <div
                key={row.period}
                className="grid grid-cols-12 items-center px-3 py-2.5 text-xs hover:bg-slate-50"
              >
                <div className="col-span-5 font-mono-num text-[#061852] font-medium truncate pr-1">
                  {row.period}
                </div>
                <div className="col-span-2 flex justify-center">
                  <span
                    className={`font-extrabold text-xl leading-none font-mono-num ${getHistoryNumberStyle(
                      row.number
                    )}`}
                  >
                    {row.number}
                  </span>
                </div>
                <div className="col-span-3 text-center font-semibold text-[#061852]">
                  {row.size}
                </div>
                <div className="col-span-2 flex items-center justify-center gap-1.5">
                  {row.colors.map((c) => (
                    <span
                      key={c}
                      className={`w-2.5 h-2.5 rounded-full ${
                        c === 'green'
                          ? 'bg-[#16B964]'
                          : c === 'violet'
                          ? 'bg-[#C048E8]'
                          : 'bg-[#F64444]'
                      }`}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Pagination Card */}
        <div className="rounded-2xl bg-white py-3 px-4 shadow-sm border border-slate-200 flex items-center justify-center gap-6">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            aria-label="Previous page"
            className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              safePage <= 1
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : 'l7-cta-gradient text-white shadow-xs'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="text-xs font-semibold text-[#061852] font-mono-num">
            {safePage}/{totalPages}
          </span>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            aria-label="Next page"
            className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              safePage >= totalPages
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : 'l7-cta-gradient text-white shadow-xs'
            }`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  if (activeTab === 'chart') {
    const rowHeight = 44;
    const svgHeight = chartRows.length * rowHeight;
    const polyPoints = chartRows
      .map((row, idx) => {
        const x = (row.number + 0.5) * 100;
        const y = idx * rowHeight + rowHeight / 2;
        return `${x},${y}`;
      })
      .join(' ');

    return (
      <div className="rounded-2xl bg-white overflow-hidden shadow-sm border border-slate-200">
        {/* Header */}
        <div className="coral-gradient grid grid-cols-12 px-3 py-3 text-white text-xs font-bold">
          <div className="col-span-5">Period</div>
          <div className="col-span-7 text-center">Number</div>
        </div>

        {/* Statistic (last 100 Periods) */}
        <div className="px-3 py-3 border-b border-slate-100 space-y-2 text-[11px]">
          <div className="grid grid-cols-12 items-center">
            <div className="col-span-5 font-semibold text-[#061852]">Statistic</div>
            <div className="col-span-7 text-slate-500 font-medium">(last {history.length} Periods)</div>
          </div>

          <div className="grid grid-cols-12 items-center">
            <div className="col-span-5 text-[#061852] font-medium">Winning Numbers</div>
            <div className="col-span-7 grid grid-cols-10 gap-0.5 justify-items-center">
              {digitStats.map((st) => (
                <span
                  key={st.d}
                  className="w-5 h-5 rounded-full border border-[#E60012] text-[#E60012] font-bold font-mono-num text-[10px] flex items-center justify-center"
                >
                  {st.d}
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-12 items-center text-slate-500">
            <div className="col-span-5 text-[#061852] font-medium">Missing</div>
            <div className="col-span-7 grid grid-cols-10 gap-0.5 text-center font-mono-num">
              {digitStats.map((st) => (
                <span key={st.d}>{st.missing}</span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-12 items-center text-slate-500">
            <div className="col-span-5 text-[#061852] font-medium">Avg missing</div>
            <div className="col-span-7 grid grid-cols-10 gap-0.5 text-center font-mono-num">
              {digitStats.map((st) => (
                <span key={st.d}>{st.avgMissing}</span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-12 items-center text-slate-500">
            <div className="col-span-5 text-[#061852] font-medium">Frequency</div>
            <div className="col-span-7 grid grid-cols-10 gap-0.5 text-center font-mono-num">
              {digitStats.map((st) => (
                <span key={st.d}>{st.freq}</span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-12 items-center text-slate-500">
            <div className="col-span-5 text-[#061852] font-medium">Max consecutive</div>
            <div className="col-span-7 grid grid-cols-10 gap-0.5 text-center font-mono-num">
              {digitStats.map((st) => (
                <span key={st.d}>{st.maxConsec}</span>
              ))}
            </div>
          </div>
        </div>

        {/* Trend Rows with SVG Polyline */}
        <div className="divide-y divide-slate-100 relative">
          {chartRows.map((row, idx) => (
            <div
              key={row.period}
              className="grid grid-cols-12 items-center px-3 relative"
              style={{ height: `${rowHeight}px` }}
            >
              <div className="col-span-4 text-[11px] font-mono-num text-[#061852] truncate pr-1">
                {row.period}
              </div>

              <div className="col-span-7 relative h-full flex items-center">
                {idx === 0 && (
                  <svg
                    viewBox={`0 0 1000 ${svgHeight}`}
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute left-0 top-0 w-full z-10"
                    style={{ height: `${svgHeight}px` }}
                    aria-hidden="true"
                  >
                    <polyline
                      fill="none"
                      stroke="#E60012"
                      strokeWidth="2.5"
                      points={polyPoints}
                    />
                  </svg>
                )}
                <div className="w-full grid grid-cols-10 items-center justify-items-center relative z-20">
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => {
                    const hit = row.number === digit;
                    return (
                      <span
                        key={digit}
                        className={`w-[18px] h-[18px] rounded-full flex items-center justify-center text-[10px] font-bold font-mono-num ${
                          hit
                            ? `${getChartDotBg(digit)} shadow-xs`
                            : 'border border-slate-300 text-slate-400 bg-slate-50'
                        }`}
                      >
                        {digit}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="col-span-1 flex justify-end">
                <span
                  className={`w-[18px] h-[18px] rounded-full text-[10px] font-extrabold text-white flex items-center justify-center ${
                    row.size === 'Big' ? 'bg-[#FFA11B]' : 'bg-[#47A2FF]'
                  }`}
                >
                  {row.size[0]}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // My History Tab (Shows Pending trades immediately + settled Win / Lose trades)
  const totalWins = allMyBets.filter((b) => b.status === 'Won').length;
  const totalLosses = allMyBets.filter((b) => b.status === 'Lost').length;
  const totalWonSum = allMyBets
    .filter((b) => b.status === 'Won')
    .reduce((acc, b) => acc + b.payout, 0);
  const totalLossSum = allMyBets
    .filter((b) => b.status === 'Lost')
    .reduce((acc, b) => acc + b.amount, 0);

  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-white shadow-sm border border-slate-200 overflow-hidden">
        {/* Top-right Detail > pill button */}
        <div className="px-3.5 pt-3 pb-1 flex items-center justify-between">
          <span className="text-xs font-bold text-[#061852]">
            My Trades ({allMyBets.length})
          </span>
          <button
            type="button"
            onClick={() => setDetailOpen(true)}
            className="inline-flex items-center gap-1 rounded-full border border-[#E60012] px-3 py-1 text-[11px] font-semibold text-[#E60012] hover:bg-rose-50 active:scale-95 transition-all cursor-pointer"
          >
            <span>Detail</span>
            <span className="w-3.5 h-3.5 rounded-full border border-[#E60012] flex items-center justify-center">
              <ChevronRight className="w-2.5 h-2.5" />
            </span>
          </button>
        </div>

        {/* Pending + Win / Lose History Rows or Clean Empty State */}
        {pagedMyHistory.length === 0 ? (
          <div className="px-4 py-10 text-center space-y-1.5">
            <div className="text-sm font-bold text-[#061852]">No Trades Yet</div>
            <p className="text-xs text-slate-500">
              Place a bet on Big, Small, Color or Number to track your live trade and result here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {pagedMyHistory.map((item) => {
              const isWin = item.status === 'Won';
              const isLost = item.status === 'Lost';
              const isPending = item.status === 'Pending';
              const isExpanded = expandedId === item.id;

              const amountFormatted = (isWin ? item.payout : item.amount).toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              });

              return (
                <div key={item.id} className="px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : item.id)}
                    className="w-full flex items-center justify-between gap-2.5 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold shrink-0 shadow-2xs ${getSelectionBadgeClass(
                          item.selection
                        )}`}
                      >
                        {item.selection}
                      </span>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#061852] font-mono-num">
                          <span className="truncate">{item.period}</span>
                          <span className="text-[9px] text-slate-400">▾</span>
                        </div>
                        <div className="text-[11px] font-semibold text-[#061852]/80 mt-0.5">
                          {item.selection} · Bet ৳{item.amount.toFixed(2)} (X{item.multiplier})
                        </div>
                        <div className="text-[10.5px] text-slate-500 font-mono-num">
                          {item.timestamp || 'Just now'}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end shrink-0">
                      <span
                        className={`min-w-[74px] text-center rounded-md border px-2.5 py-0.5 text-[11px] font-semibold leading-tight ${
                          isWin
                            ? 'border-emerald-200 text-emerald-700 bg-emerald-50'
                            : isLost
                            ? 'border-rose-200 text-rose-700 bg-rose-50'
                            : 'border-amber-200 text-amber-700 bg-amber-50 animate-pulse'
                        }`}
                      >
                        {isWin ? 'Win' : isLost ? 'Lose' : 'Pending'}
                      </span>
                      <span
                        className={`text-[12.5px] font-semibold font-mono-num mt-1 ${
                          isWin
                            ? 'text-[#059669]'
                            : isLost
                            ? 'text-[#E60012]'
                            : 'text-[#D97706]'
                        }`}
                      >
                        {isWin
                          ? `+৳${amountFormatted}`
                          : isPending
                          ? `৳${amountFormatted}`
                          : `-৳${amountFormatted}`}
                      </span>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="mt-2.5 rounded-xl bg-[#F3F6FB] border border-slate-200 px-3 py-2 text-[11px] text-slate-500 space-y-1">
                      <div className="flex justify-between">
                        <span>Order Number</span>
                        <span className="font-mono-num font-bold text-[#061852]">{item.id}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Select</span>
                        <span className="font-bold text-[#061852]">
                          {item.selection} (X{item.multiplier})
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Purchase Amount</span>
                        <span className="font-mono-num font-bold text-[#061852]">
                          ৳{item.amount.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Status</span>
                        <span
                          className={`font-bold ${
                            isWin ? 'text-[#059669]' : isLost ? 'text-[#E60012]' : 'text-[#D97706]'
                          }`}
                        >
                          {isWin ? 'Win' : isLost ? 'Lose' : 'Waiting for 30s Draw'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pagination Card */}
      {allMyBets.length > 0 && (
        <div className="rounded-2xl bg-white py-3 px-4 shadow-sm border border-slate-200 flex items-center justify-center gap-6">
          <button
            type="button"
            disabled={safeMyPage <= 1}
            onClick={() => setMyPage((p) => Math.max(1, p - 1))}
            aria-label="Previous history page"
            className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              safeMyPage <= 1
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : 'l7-cta-gradient text-white shadow-xs'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="text-xs font-semibold text-[#061852] font-mono-num">
            {safeMyPage}/{myTotalPages}
          </span>

          <button
            type="button"
            disabled={safeMyPage >= myTotalPages}
            onClick={() => setMyPage((p) => Math.min(myTotalPages, p + 1))}
            aria-label="Next history page"
            className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              safeMyPage >= myTotalPages
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : 'l7-cta-gradient text-white shadow-xs'
            }`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Detail Summary Modal */}
      <ModalSheet
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title="My Win & Lose History Detail"
        tone="light"
      >
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-center">
              <div className="text-emerald-700 font-semibold">Total Wins ({totalWins})</div>
              <div className="text-base font-extrabold text-[#059669] font-mono-num mt-0.5">
                +৳{totalWonSum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-center">
              <div className="text-rose-700 font-semibold">Total Losses ({totalLosses})</div>
              <div className="text-base font-extrabold text-[#E60012] font-mono-num mt-0.5">
                -৳{totalLossSum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            Tap any entry in My History to view the period ID, selected side, multiplier, and order
            details.
          </p>
        </div>
      </ModalSheet>
    </div>
  );
};
