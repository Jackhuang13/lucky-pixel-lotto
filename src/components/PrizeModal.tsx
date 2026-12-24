import React from 'react';
import { HistoricalDraw, TicketCheckSummary } from '../types/lottery';
import { TicketBallRow } from './TicketBallRow';
import { Trophy, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';

interface PrizeModalProps {
  title: string;
  subtitle: string;
  summaries: TicketCheckSummary[];
  virtualDraw?: HistoricalDraw | null;
  onClose: () => void;
}

export const PrizeModal: React.FC<PrizeModalProps> = ({
  title,
  subtitle,
  summaries,
  virtualDraw,
  onClose,
}) => {
  const totalWins = summaries.reduce((acc, s) => acc + s.totalWinningDraws, 0);
  const totalPrize = summaries.reduce((acc, s) => acc + s.totalEstimatedPrize, 0);

  // Aggregate prize tiers across all checked tickets
  const aggregateTiers: Record<string, { count: number; rank: number }> = {};
  for (const s of summaries) {
    for (const [tier, info] of Object.entries(s.tierCounts)) {
      if (!aggregateTiers[tier]) {
        aggregateTiers[tier] = { count: 0, rank: info.rank };
      }
      aggregateTiers[tier].count += info.count;
    }
  }
  const sortedTiers = Object.entries(aggregateTiers).sort((a, b) => a[1].rank - b[1].rank);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2A1D15]/70 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-md max-h-[86dvh] overflow-y-auto bg-[#FFFDF5] pixel-box p-5 space-y-4">
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#3E2A1E] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 bg-[#F5B041] pixel-box-sm flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-[#3E2A1E]" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#3E2A1E]">{title}</h2>
              <p className="text-xs text-[#7D5E46] font-body">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            aria-label="關閉視窗"
            className="min-w-[44px] min-h-[44px] bg-[#FCECC9] flex items-center justify-center pixel-btn-sm cursor-pointer"
          >
            <X className="w-5 h-5 text-[#3E2A1E]" />
          </button>
        </div>

        {/* Optional Virtual Draw Banner */}
        {virtualDraw && (
          <div className="p-3 bg-[#F6E9CE] border-2 border-[#3E2A1E] space-y-2">
            <div className="text-xs font-bold text-[#3E2A1E]">
              本期模擬開獎號碼（{virtualDraw.period}）
            </div>
            <TicketBallRow
              game={virtualDraw.game}
              zone1={virtualDraw.zone1}
              zone2={virtualDraw.zone2}
              size="sm"
            />
          </div>
        )}

        {/* Headline Result */}
        <div className="p-4 bg-[#FAF1DE] border-2 border-[#3E2A1E] text-center space-y-1.5 tabular-nums">
          {totalWins > 0 ? (
            <>
              <div className="text-sm font-bold text-[#2E7D4B]">
                恭喜！共計中獎 {totalWins} 次
              </div>
              <div className="text-2xl font-bold text-[#E85D4A]">
                NT$ {totalPrize.toLocaleString()}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-1 text-xs font-bold text-[#3E2A1E]">
                {sortedTiers.map(([tier, info]) => (
                  <span key={tier}>
                    {tier} ×{info.count}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="text-base font-bold text-[#5C412D]">本次核對尚未中獎</div>
              <p className="text-xs text-[#7D5E46] font-body">
                試試調整精華池規則或搖出新的幸運號碼吧！
              </p>
            </>
          )}
        </div>

        {/* Winning Matches Preview */}
        {totalWins > 0 && (
          <div className="space-y-2.5">
            <div className="text-xs font-bold text-[#5C412D]">中獎明細（綠色為對中球號）</div>
            {summaries
              .filter((s) => s.totalWinningDraws > 0)
              .map((s) => (
                <div
                  key={s.ticket.id}
                  className="p-3 bg-[#FFFDF7] border-2 border-[#D6C2A1] space-y-2"
                >
                  <div className="flex items-center justify-between text-xs font-bold text-[#3E2A1E]">
                    <span>{s.ticket.label || '收藏號碼'}</span>
                    <span className="text-[#2E7D4B] tabular-nums">
                      最佳：{s.bestPrize?.tier}
                    </span>
                  </div>
                  {s.matches.slice(0, 3).map((m) => (
                    <div key={`${s.ticket.id}-${m.draw.period}`} className="space-y-1">
                      <div className="text-[11px] text-[#7D5E46] font-body tabular-nums">
                        第 {m.draw.period} 期 · {m.prize?.tier}（{m.prize?.description}）
                      </div>
                      <TicketBallRow
                        game={s.ticket.game}
                        zone1={s.ticket.zone1}
                        zone2={s.ticket.zone2}
                        matchedZone1={m.matchedZone1}
                        matchedZone2={m.matchedZone2}
                        size="sm"
                      />
                    </div>
                  ))}
                </div>
              ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          className="w-full min-h-[46px] bg-[#F5B041] hover:bg-[#F7BE5C] text-[#3E2A1E] font-bold text-sm pixel-btn cursor-pointer"
        >
          太棒了，繼續遊戲
        </button>
      </div>
    </div>
  );
};
