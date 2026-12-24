import React from 'react';
import { GameType, TicketStats } from '../types/lottery';
import { padNum } from '../engine/lotteryEngine';

interface TicketBallRowProps {
  game: GameType;
  zone1: number[];
  zone2: number | null;
  matchedZone1?: number[];
  matchedZone2?: boolean;
  revealedCount?: number; // When animating ball-by-ball reveal
  size?: 'sm' | 'md' | 'lg';
  stats?: TicketStats;
  showStats?: boolean;
}

export const TicketBallRow: React.FC<TicketBallRowProps> = ({
  game,
  zone1,
  zone2,
  matchedZone1,
  matchedZone2,
  revealedCount,
  size = 'md',
  stats,
  showStats = false,
}) => {
  const matchSet = matchedZone1 ? new Set(matchedZone1) : null;
  const totalSlots = game === 'power' ? 7 : 6;
  const shown = revealedCount === undefined ? totalSlots : revealedCount;

  const sizeClass =
    size === 'lg'
      ? 'w-11 h-11 text-lg'
      : size === 'sm'
        ? 'w-8 h-8 text-xs'
        : 'w-9 h-9 text-sm';

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {Array.from({ length: 6 }).map((_, idx) => {
          const num = zone1[idx];
          const isVisible = num !== undefined && idx < shown;
          const isMatched = isVisible && matchSet?.has(num);

          return (
            <div
              key={`z1-${idx}`}
              className={`${sizeClass} relative flex items-center justify-center font-pixel font-bold tabular-nums select-none ${
                isVisible
                  ? isMatched
                    ? 'bg-[#48A868] text-[#FFFDF7] pixel-box-sm animate-ball-pop'
                    : 'bg-[#FFD166] text-[#3E2A1E] pixel-box-sm animate-ball-pop'
                  : 'bg-[#EFE2C6] text-[#9E886B] border-2 border-dashed border-[#BFA888]'
              }`}
            >
              {/* Tiny pixel glossy highlight dot */}
              {isVisible && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1 left-1 w-1.5 h-1.5 bg-white/75"
                />
              )}
              <span>{isVisible ? padNum(num) : '--'}</span>
            </div>
          );
        })}

        {game === 'power' && (
          <>
            <span className="text-[#8A6D53] font-bold px-0.5 select-none" aria-hidden="true">
              +
            </span>
            {(() => {
              const isVisible = zone2 !== null && shown >= 7;
              const isMatched = isVisible && Boolean(matchedZone2);
              return (
                <div
                  className={`${sizeClass} relative flex items-center justify-center font-pixel font-bold tabular-nums select-none ${
                    isVisible
                      ? isMatched
                        ? 'bg-[#48A868] text-[#FFFDF7] pixel-box-sm ring-2 ring-[#FFD166] animate-ball-pop'
                        : 'bg-[#E85D4A] text-[#FFFDF7] pixel-box-sm animate-ball-pop'
                      : 'bg-[#F7DFD9] text-[#BA887E] border-2 border-dashed border-[#D9A79E]'
                  }`}
                >
                  {isVisible && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1 left-1 w-1.5 h-1.5 bg-white/70"
                    />
                  )}
                  <span>{isVisible && zone2 !== null ? padNum(zone2) : '--'}</span>
                </div>
              );
            })()}
          </>
        )}

        {/* For 大樂透 historical draw display, zone2 is 特別號 */}
        {game === 'lotto' && zone2 !== null && (
          <>
            <span className="text-xs text-[#8A6D53] font-bold pl-1 select-none">特</span>
            <div
              className={`${sizeClass} relative flex items-center justify-center font-pixel font-bold tabular-nums select-none ${
                matchedZone2
                  ? 'bg-[#48A868] text-[#FFFDF7] pixel-box-sm'
                  : 'bg-[#6DB6D9] text-[#FFFDF7] pixel-box-sm'
              }`}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 left-1 w-1.5 h-1.5 bg-white/70"
              />
              <span>{padNum(zone2)}</span>
            </div>
          </>
        )}
      </div>

      {showStats && stats && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6B503B] tabular-nums font-body">
          <span>總和 {stats.sum}</span>
          <span aria-hidden="true">·</span>
          <span>奇偶 {stats.odd}:{stats.even}</span>
          <span aria-hidden="true">·</span>
          <span>大小 {stats.big}:{stats.small}</span>
          <span aria-hidden="true">·</span>
          <span>連號 {stats.maxConsecutive === 1 ? '無' : `${stats.maxConsecutive}連`}</span>
          {stats.hasSameLastDigit && (
            <>
              <span aria-hidden="true">·</span>
              <span>含同尾</span>
            </>
          )}
        </div>
      )}
    </div>
  );
};
