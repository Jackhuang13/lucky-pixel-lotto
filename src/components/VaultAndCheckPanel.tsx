import React, { useMemo, useState } from 'react';
import {
  FilterOptions,
  GameType,
  HistoricalDraw,
  LotteryTicket,
  TicketCheckSummary,
} from '../types/lottery';
import {
  checkTicketAgainstDraws,
  computeTicketStats,
  evaluateFilterRules,
  GAME_CONFIG,
  padNum,
  secureRandomId,
} from '../engine/lotteryEngine';
import { TicketBallRow } from './TicketBallRow';
import { soundEngine } from '../audio/soundEngine';
import { Trash2, Trophy, Plus, Sparkles, CheckCircle2 } from 'lucide-react';

interface VaultAndCheckPanelProps {
  game: GameType;
  filters: FilterOptions;
  savedTickets: LotteryTicket[];
  draws: HistoricalDraw[];
  onSaveManualTicket: (ticket: LotteryTicket) => void;
  onDeleteTicket: (id: string) => void;
  onVirtualDrawCheck: () => void;
  onShowPrizeSummary: (summaries: TicketCheckSummary[], periodsN: number) => void;
}

export const VaultAndCheckPanel: React.FC<VaultAndCheckPanelProps> = ({
  game,
  filters,
  savedTickets,
  draws,
  onSaveManualTicket,
  onDeleteTicket,
  onVirtualDrawCheck,
  onShowPrizeSummary,
}) => {
  const cfg = GAME_CONFIG[game];
  const gameTickets = useMemo(
    () => savedTickets.filter((t) => t.game === game),
    [savedTickets, game]
  );

  const [subView, setSubView] = useState<'vault' | 'manual'>('vault');
  const [checkPeriodsN, setCheckPeriodsN] = useState<number>(Math.min(30, draws.length));
  const [checkResults, setCheckResults] = useState<TicketCheckSummary[] | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Manual pick state
  const [pickedZ1, setPickedZ1] = useState<number[]>([]);
  const [pickedZ2, setPickedZ2] = useState<number | null>(null);
  const [customLabel, setCustomLabel] = useState('');

  const effectiveN = Math.min(checkPeriodsN, draws.length);

  const manualValidation = useMemo(() => {
    if (pickedZ1.length !== 6) return null;
    return evaluateFilterRules(pickedZ1, game, filters);
  }, [pickedZ1, game, filters]);

  const toggleZ1 = (num: number) => {
    soundEngine.playClick();
    setPickedZ1((prev) => {
      if (prev.includes(num)) return prev.filter((x) => x !== num);
      if (prev.length >= 6) return prev;
      return [...prev, num].sort((a, b) => a - b);
    });
  };

  const handleSaveManual = () => {
    if (pickedZ1.length !== 6) return;
    if (game === 'power' && pickedZ2 === null) return;

    const newTicket: LotteryTicket = {
      id: secureRandomId('manual'),
      game,
      zone1: [...pickedZ1].sort((a, b) => a - b),
      zone2: game === 'power' ? pickedZ2 : null,
      createdAt: Date.now(),
      label: customLabel.trim() || '個人自選號',
      source: 'manual',
      stats: computeTicketStats(pickedZ1, game),
    };
    soundEngine.playSaveTicket();
    onSaveManualTicket(newTicket);
    setPickedZ1([]);
    setPickedZ2(null);
    setCustomLabel('');
    setSubView('vault');
  };

  const runBatchPrizeCheck = () => {
    if (gameTickets.length === 0) return;
    const targetDraws = draws.slice(0, effectiveN);
    const summaries = gameTickets.map((tk) => checkTicketAgainstDraws(tk, targetDraws));
    setCheckResults(summaries);
    const anyWin = summaries.some((s) => s.totalWinningDraws > 0);
    if (anyWin) {
      soundEngine.playPrizeWin();
    } else {
      soundEngine.playClick();
    }
    onShowPrizeSummary(summaries, effectiveN);
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation switcher: Saved Vault & Check vs Manual Pick */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setSubView('vault');
          }}
          className={`min-h-[46px] px-3 py-2 text-sm font-bold pixel-btn-sm whitespace-nowrap cursor-pointer ${
            subView === 'vault'
              ? 'bg-[#E85D4A] text-[#FFFDF7]'
              : 'bg-[#FFFDF5] text-[#3E2A1E] hover:bg-[#FCECC9]'
          }`}
        >
          收藏號碼與對獎 ({gameTickets.length})
        </button>
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setSubView('manual');
          }}
          className={`min-h-[46px] px-3 py-2 text-sm font-bold pixel-btn-sm whitespace-nowrap flex items-center justify-center gap-1 cursor-pointer ${
            subView === 'manual'
              ? 'bg-[#48A868] text-[#FFFDF7]'
              : 'bg-[#FFFDF5] text-[#3E2A1E] hover:bg-[#FCECC9]'
          }`}
        >
          <Plus className="w-4 h-4" />
          個人自選號碼
        </button>
      </div>

      {subView === 'manual' ? (
        <div className="bg-[#FFFDF5] pixel-box p-4 space-y-4">
          <div className="flex items-center justify-between border-b-2 border-[#3E2A1E] pb-2">
            <div>
              <h2 className="text-base font-bold text-[#3E2A1E]">自選{cfg.name}號碼</h2>
              <p className="text-xs text-[#7D5E46] font-body tabular-nums">
                第一區已選 {pickedZ1.length}/6 碼
                {game === 'power' ? ` · 第二區 ${pickedZ2 ? padNum(pickedZ2) : '未選'}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setPickedZ1([]);
                setPickedZ2(null);
              }}
              className="min-h-[44px] min-w-[44px] px-3 bg-[#FCECC9] text-[#3E2A1E] text-xs font-bold pixel-btn-sm cursor-pointer"
            >
              清空重選
            </button>
          </div>

          {/* Zone 1 Number Grid (>=44px touch targets) */}
          <div>
            <div className="text-xs font-bold text-[#5C412D] mb-2">
              第一區（點選 6 個號碼，01~{cfg.zone1Max}）
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5">
              {Array.from({ length: cfg.zone1Max }, (_, i) => i + 1).map((num) => {
                const selected = pickedZ1.includes(num);
                const disabled = !selected && pickedZ1.length >= 6;
                return (
                  <button
                    key={num}
                    type="button"
                    disabled={disabled}
                    onClick={() => toggleZ1(num)}
                    className={`min-h-[44px] min-w-[44px] text-xs font-bold tabular-nums pixel-btn-sm cursor-pointer ${
                      selected
                        ? 'bg-[#FFD166] text-[#3E2A1E]'
                        : disabled
                          ? 'bg-[#EFE2C6] text-[#B39E84] opacity-60 cursor-not-allowed'
                          : 'bg-[#FFFDF7] text-[#3E2A1E] hover:bg-[#FCECC9]'
                    }`}
                  >
                    {padNum(num)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Zone 2 Number Grid for Power Lottery */}
          {game === 'power' && (
            <div className="pt-2 border-t-2 border-[#E6D6B8]">
              <div className="text-xs font-bold text-[#B84B39] mb-2">
                第二區（點選 1 個紅球，01~08）
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                {Array.from({ length: 8 }, (_, i) => i + 1).map((num) => {
                  const selected = pickedZ2 === num;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setPickedZ2(selected ? null : num);
                      }}
                      className={`min-h-[44px] min-w-[44px] text-xs font-bold tabular-nums pixel-btn-sm cursor-pointer ${
                        selected
                          ? 'bg-[#E85D4A] text-[#FFFDF7]'
                          : 'bg-[#FFFDF7] text-[#B84B39] hover:bg-[#FADBD8]'
                      }`}
                    >
                      {padNum(num)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Live Essence Pool Rule Check */}
          {manualValidation && (
            <div className="p-3 bg-[#F6E9CE] border-2 border-[#3E2A1E] space-y-1.5 text-xs font-body">
              <div className="font-bold text-[#3E2A1E] flex items-center gap-1.5">
                <CheckCircle2
                  className={`w-4 h-4 ${manualValidation.passedAll ? 'text-[#48A868]' : 'text-[#C68B59]'}`}
                />
                {manualValidation.passedAll
                  ? '完全符合目前勾選的精華池條件！'
                  : '已選滿 6 碼（部分統計與目前篩選條件不同，仍可儲存）'}
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[#5C412D] tabular-nums">
                <span>
                  總和 {manualValidation.stats.sum} ({manualValidation.sumOk ? '符合' : '超出'})
                </span>
                <span>
                  連號 {manualValidation.stats.maxConsecutive === 1 ? '無' : `${manualValidation.stats.maxConsecutive}連`} ({manualValidation.consecutiveOk ? '符合' : '未符'})
                </span>
                <span>
                  奇偶 {manualValidation.stats.odd}:{manualValidation.stats.even} ({manualValidation.oddEvenOk ? '符合' : '未符'})
                </span>
                <span>
                  大小 {manualValidation.stats.big}:{manualValidation.stats.small} ({manualValidation.bigSmallOk ? '符合' : '未符'})
                </span>
              </div>
            </div>
          )}

          {/* Optional custom ticket label + Save */}
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              maxLength={18}
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              placeholder="備註名稱（例如：幸運生日號）"
              className="flex-1 min-h-[44px] bg-[#FFFDF7] border-2 border-[#3E2A1E] px-3 text-sm font-body text-[#3E2A1E]"
            />
            <button
              type="button"
              disabled={pickedZ1.length !== 6 || (game === 'power' && pickedZ2 === null)}
              onClick={handleSaveManual}
              className="min-h-[44px] px-5 bg-[#48A868] disabled:bg-[#C9BFA8] disabled:text-[#7D705F] text-[#FFFDF7] text-sm font-bold pixel-btn whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
            >
              儲存自選號碼
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* N-Period Prize Checker Control Bar */}
          <div className="bg-[#FFFDF5] pixel-box p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-[#3E2A1E]">
              <div>
                <h2 className="text-base font-bold text-[#3E2A1E]">N 期自動對獎機</h2>
                <p className="text-xs text-[#7D5E46] font-body">
                  依台灣彩券官方獎項規則核對頭獎至普獎
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playLeverPull();
                  onVirtualDrawCheck();
                }}
                disabled={gameTickets.length === 0}
                className="min-h-[44px] px-3 bg-[#FCECC9] hover:bg-[#F5DFAD] disabled:opacity-50 text-[#3E2A1E] text-xs font-bold pixel-btn-sm flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                模擬開獎對獎
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-[#5C412D]">
                <span>選擇對獎期數 N（目前已載入 {draws.length} 期）：</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[10, 20, 30, 50, draws.length]
                  .filter((v, idx, arr) => v > 0 && arr.indexOf(v) === idx)
                  .slice(0, 5)
                  .map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setCheckPeriodsN(n);
                      }}
                      className={`min-h-[44px] text-xs font-bold tabular-nums pixel-btn-sm cursor-pointer ${
                        effectiveN === n
                          ? 'bg-[#F5B041] text-[#3E2A1E]'
                          : 'bg-[#FFFDF7] text-[#3E2A1E] hover:bg-[#FCECC9]'
                      }`}
                    >
                      {n === draws.length ? `全${n}期` : `近${n}期`}
                    </button>
                  ))}
              </div>
            </div>

            <button
              type="button"
              disabled={gameTickets.length === 0}
              onClick={runBatchPrizeCheck}
              className="w-full min-h-[48px] bg-[#E85D4A] hover:bg-[#EF6B59] disabled:bg-[#C9BFA8] disabled:text-[#7D705F] text-[#FFFDF7] font-bold text-sm pixel-btn flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              <Trophy className="w-4 h-4" />
              一鍵對獎最近 {effectiveN} 期（共 {gameTickets.length} 組儲存號碼）
            </button>
          </div>

          {/* Saved Tickets List + Inline Check Badges */}
          <div className="bg-[#FFFDF5] pixel-box p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#3E2A1E]">已收藏的{cfg.name}號碼</h3>
              <span className="text-xs text-[#7D5E46] font-body tabular-nums">
                自動儲存於本機
              </span>
            </div>

            {gameTickets.length === 0 ? (
              <div className="py-8 text-center space-y-2 border-2 border-dashed border-[#D6C2A1] bg-[#FAF1DE]">
                <p className="text-sm font-bold text-[#5C412D]">尚未收藏任何{cfg.name}號碼</p>
                <p className="text-xs text-[#7D5E46] font-body">
                  回到「搖獎機」搖出幸運號並點擊收藏，或點上方「個人自選號碼」建立！
                </p>
              </div>
            ) : (
              <div className="divide-y-2 divide-[#E6D6B8]">
                {gameTickets.map((tk) => {
                  const summary = checkResults?.find((r) => r.ticket.id === tk.id);
                  const tierEntries = summary
                    ? Object.entries(summary.tierCounts).sort((a, b) => a[1].rank - b[1].rank)
                    : [];

                  return (
                    <div key={tk.id} className="py-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-body text-[#6B503B] truncate">
                          <span className="font-bold text-[#3E2A1E]">
                            {tk.label || (tk.source === 'manual' ? '自選號碼' : '搖獎精華號')}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span>{tk.source === 'manual' ? '手動自選' : '搖獎機'}</span>
                        </div>
                        {pendingDeleteId === tk.id ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playClick();
                                onDeleteTicket(tk.id);
                                setCheckResults((prev) =>
                                  prev ? prev.filter((r) => r.ticket.id !== tk.id) : null
                                );
                                setPendingDeleteId(null);
                              }}
                              className="min-h-[44px] min-w-[44px] px-2.5 bg-[#E85D4A] hover:bg-[#EF6B59] text-[#FFFDF7] text-xs font-bold pixel-btn-sm whitespace-nowrap cursor-pointer"
                            >
                              確認刪除
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playClick();
                                setPendingDeleteId(null);
                              }}
                              className="min-h-[44px] min-w-[44px] px-2.5 bg-[#FCECC9] hover:bg-[#F5DFAD] text-[#3E2A1E] text-xs font-bold pixel-btn-sm whitespace-nowrap cursor-pointer"
                            >
                              取消
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setPendingDeleteId(tk.id);
                            }}
                            aria-label="刪除此組號碼"
                            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#8A6D53] hover:text-[#E85D4A] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <TicketBallRow
                        game={tk.game}
                        zone1={tk.zone1}
                        zone2={tk.zone2}
                        size="sm"
                        stats={tk.stats}
                        showStats
                      />

                      {summary && (
                        <div className="mt-2 p-2.5 bg-[#F6E9CE] border-2 border-[#3E2A1E] space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-bold">
                            {summary.totalWinningDraws > 0 ? (
                              <span className="text-[#2E7D4B] tabular-nums">
                                近 {summary.periodsChecked} 期共中獎 {summary.totalWinningDraws} 次（估計獎金 NT${summary.totalEstimatedPrize.toLocaleString()}）
                              </span>
                            ) : (
                              <span className="text-[#7D5E46]">
                                近 {summary.periodsChecked} 期尚未中獎，再接再厲！
                              </span>
                            )}
                          </div>

                          {tierEntries.length > 0 && (
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-[#B84B39] tabular-nums">
                              {tierEntries.map(([tier, info]) => (
                                <span key={tier}>
                                  {tier} ×{info.count}
                                </span>
                              ))}
                            </div>
                          )}

                          {summary.matches.length > 0 && (
                            <div className="space-y-1.5 pt-1 border-t border-[#D6C2A1]">
                              {summary.matches.slice(0, 4).map((m, mIdx) => (
                                <div
                                  key={`${tk.id}-${m.draw.period}-${mIdx}`}
                                  className="text-[11px] font-body text-[#3E2A1E] space-y-1"
                                >
                                  <div className="flex items-center justify-between tabular-nums">
                                    <span className="font-bold">
                                      第 {m.draw.period} 期 · {m.prize?.tier}（{m.prize?.description}）
                                    </span>
                                    <span className="text-[#2E7D4B] font-bold">
                                      NT${m.prize?.estimatedPrize.toLocaleString()}
                                    </span>
                                  </div>
                                  <TicketBallRow
                                    game={tk.game}
                                    zone1={m.draw.zone1}
                                    zone2={m.draw.zone2}
                                    matchedZone1={m.matchedZone1}
                                    matchedZone2={m.matchedZone2}
                                    size="sm"
                                  />
                                </div>
                              ))}
                              {summary.matches.length > 4 && (
                                <div className="text-[11px] text-[#7D5E46] font-body">
                                  另有 {summary.matches.length - 4} 期中獎記錄…
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
