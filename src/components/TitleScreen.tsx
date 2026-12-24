import React, { useEffect } from 'react';
import { PixelMachineCanvas } from './PixelMachineCanvas';
import { GameType } from '../types/lottery';

interface TitleScreenProps {
  selectedGame: GameType;
  onSelectGame: (game: GameType) => void;
  onStart: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedGame,
  onSelectGame,
  onStart,
}) => {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onStart]);

  return (
    <div className="min-h-dvh w-full bg-pixel-cozy flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-y-auto overflow-x-hidden">
      {/* Decorative cozy corner pixel bunting */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 h-3 bg-[#E85D4A] border-b-[3px] border-[#3E2A1E]" />

      <div className="w-full max-w-md lg:max-w-3xl flex flex-col lg:flex-row items-center justify-center gap-6 lg:gap-10 z-10">
        {/* Left/Top: Live animated pixel lottery machine preview */}
        <div className="w-full max-w-[330px] animate-float-slow">
          <PixelMachineCanvas
            game={selectedGame}
            phase="IDLE"
            revealedBall={null}
            onLeverClick={onStart}
          />
        </div>

        {/* Right/Bottom: Bespoke Pixel SVG Title Lockup & Start CTA */}
        <div className="w-full max-w-[360px] flex flex-col items-center lg:items-start text-center lg:text-left space-y-5">
          {/* Bespoke inline pixel-art SVG lockup */}
          <div className="space-y-2">
            <svg
              viewBox="0 0 280 74"
              className="w-[260px] sm:w-[280px] h-auto mx-auto lg:mx-0 pixel-art"
              role="img"
              aria-label="幸運搖搖樂 威力彩像素小舖"
            >
              {/* Wooden signboard frame */}
              <rect x="4" y="4" width="272" height="64" fill="#3E2A1E" />
              <rect x="7" y="7" width="266" height="58" fill="#FFFDF5" />
              <rect x="10" y="10" width="260" height="52" fill="#FDECC8" />
              {/* Corner gold rivets */}
              <rect x="13" y="13" width="5" height="5" fill="#F5B041" />
              <rect x="262" y="13" width="5" height="5" fill="#F5B041" />
              <rect x="13" y="54" width="5" height="5" fill="#F5B041" />
              <rect x="262" y="54" width="5" height="5" fill="#F5B041" />
              {/* Lucky pixel clover left */}
              <rect x="28" y="25" width="7" height="7" fill="#48A868" />
              <rect x="21" y="32" width="7" height="7" fill="#48A868" />
              <rect x="35" y="32" width="7" height="7" fill="#48A868" />
              <rect x="28" y="39" width="7" height="7" fill="#34824E" />
              <rect x="28" y="32" width="7" height="7" fill="#6BCB8B" />
              {/* Lucky pixel red ball right */}
              <rect x="240" y="26" width="16" height="16" fill="#3E2A1E" />
              <rect x="242" y="28" width="12" height="12" fill="#E85D4A" />
              <rect x="244" y="30" width="3" height="3" fill="#FFFDF5" />
              {/* Title text */}
              <text
                x="140"
                y="37"
                textAnchor="middle"
                fill="#3E2A1E"
                fontSize="24"
                fontWeight="700"
                fontFamily="DotGothic16, Noto Sans TC, sans-serif"
              >
                幸運搖搖樂
              </text>
              <text
                x="140"
                y="54"
                textAnchor="middle"
                fill="#B84B39"
                fontSize="12"
                fontWeight="700"
                fontFamily="DotGothic16, Noto Sans TC, sans-serif"
              >
                威力彩 · 大樂透 精華池小舖
              </text>
            </svg>

            <p className="text-sm text-[#5C412D] font-body leading-relaxed">
              拉下像素搖獎機，套用總和、雙連號、奇偶與大小比精華規則，收藏幸運號碼並一鍵對獎 N 期！
            </p>
          </div>

          {/* Game mode quick pick */}
          <div className="w-full grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onSelectGame('power')}
              className={`min-h-[46px] px-3 py-2 font-bold text-sm pixel-btn-sm whitespace-nowrap cursor-pointer ${
                selectedGame === 'power'
                  ? 'bg-[#E85D4A] text-[#FFFDF7]'
                  : 'bg-[#FFFDF5] text-[#3E2A1E] hover:bg-[#FCECC9]'
              }`}
            >
              威力彩 6/38+1/8
            </button>
            <button
              type="button"
              onClick={() => onSelectGame('lotto')}
              className={`min-h-[46px] px-3 py-2 font-bold text-sm pixel-btn-sm whitespace-nowrap cursor-pointer ${
                selectedGame === 'lotto'
                  ? 'bg-[#48A868] text-[#FFFDF7]'
                  : 'bg-[#FFFDF5] text-[#3E2A1E] hover:bg-[#FCECC9]'
              }`}
            >
              大樂透 6/49
            </button>
          </div>

          {/* Primary Start CTA */}
          <button
            type="button"
            onClick={onStart}
            className="w-full min-h-[54px] px-6 py-3 bg-[#F5B041] hover:bg-[#F7BE5C] text-[#3E2A1E] font-bold text-lg tracking-wider pixel-btn cursor-pointer"
          >
            開始遊戲
          </button>

          {/* Single flat control-hint line */}
          <p className="text-xs text-[#7D5E46] font-body">
            點擊或按 Space 搖獎 · 支援手機震動與晶片音樂
          </p>
        </div>
      </div>
    </div>
  );
};
