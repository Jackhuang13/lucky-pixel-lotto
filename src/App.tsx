import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FilterOptions,
  GameType,
  HistoricalDraw,
  LotteryTicket,
  TicketCheckSummary,
} from './types/lottery';
import {
  analyzeHistory,
  checkTicketAgainstDraws,
  GAME_CONFIG,
  generateTickets,
} from './engine/lotteryEngine';
import { buildHistoricalArchive, generateVirtualDraw } from './data/historicalDraws';
import { soundEngine } from './audio/soundEngine';
import { MachinePhase, PixelMachineCanvas } from './components/PixelMachineCanvas';
import { TitleScreen } from './components/TitleScreen';
import { TicketBallRow } from './components/TicketBallRow';
import { FilterPanel } from './components/FilterPanel';
import { HistoryAnalysisPanel } from './components/HistoryAnalysisPanel';
import { VaultAndCheckPanel } from './components/VaultAndCheckPanel';
import { PrizeModal } from './components/PrizeModal';
import { LandscapeGuardOverlay } from './components/LandscapeGuardOverlay';
import {
  Volume2,
  VolumeX,
  Music,
  Smartphone,
  SlidersHorizontal,
  BarChart3,
  BookmarkCheck,
  Sparkles,
  Home,
  Bookmark,
  Check,
  Trophy,
} from 'lucide-react';

type ScreenState = 'TITLE' | 'PLAYING';
type MobileTab = 'machine' | 'rules' | 'history' | 'vault';
type DesktopSideTab = 'rules' | 'history' | 'vault';

const STORAGE_KEYS = {
  SAVED_TICKETS: 'lucky_pixel_lotto_tickets_v1',
  FILTERS: 'lucky_pixel_lotto_filters_v1',
  CUSTOM_DRAWS: 'lucky_pixel_lotto_custom_draws_v1',
  PERIOD_COUNT: 'lucky_pixel_lotto_periods_v1',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [screen, setScreen] = useState<ScreenState>('TITLE');
  const [game, setGame] = useState<GameType>('power');
  const [mobileTab, setMobileTab] = useState<MobileTab>('machine');
  const [desktopSideTab, setDesktopSideTab] = useState<DesktopSideTab>('rules');

  // Audio & Haptics toggles
  const [bgmOn, setBgmOn] = useState(true);
  const [sfxOn, setSfxOn] = useState(true);
  const [vibrateOn, setVibrateOn] = useState(true);

  // Per-game checkable filter options (initialized from plan defaults)
  const [filtersByGame, setFiltersByGame] = useState<Record<GameType, FilterOptions>>(() =>
    loadJson<Record<GameType, FilterOptions>>(STORAGE_KEYS.FILTERS, {
      power: { ...GAME_CONFIG.power.defaultFilters },
      lotto: { ...GAME_CONFIG.lotto.defaultFilters },
    })
  );
  const [batchCount, setBatchCount] = useState<number>(1);

  // Historical draw state (N periods + optional user-imported draws)
  const [loadedPeriodCount, setLoadedPeriodCount] = useState<number>(() =>
    loadJson<number>(STORAGE_KEYS.PERIOD_COUNT, 30)
  );
  const [customDrawsByGame, setCustomDrawsByGame] = useState<Record<GameType, HistoricalDraw[]>>(
    () =>
      loadJson<Record<GameType, HistoricalDraw[]>>(STORAGE_KEYS.CUSTOM_DRAWS, {
        power: [],
        lotto: [],
      })
  );

  // Saved tickets vault
  const [savedTickets, setSavedTickets] = useState<LotteryTicket[]>(() =>
    loadJson<LotteryTicket[]>(STORAGE_KEYS.SAVED_TICKETS, [])
  );

  // Machine draw choreography state
  const [machinePhase, setMachinePhase] = useState<MachinePhase>('IDLE');
  const [currentBatch, setCurrentBatch] = useState<LotteryTicket[]>([]);
  const [revealedCount, setRevealedCount] = useState<number>(0);
  const [chuteBall, setChuteBall] = useState<{ num: number; isSpecial: boolean } | null>(null);
  const [relaxedNotice, setRelaxedNotice] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Prize Check Modal state
  const [prizeModal, setPrizeModal] = useState<{
    title: string;
    subtitle: string;
    summaries: TicketCheckSummary[];
    virtualDraw?: HistoricalDraw | null;
  } | null>(null);

  const timersRef = useRef<number[]>([]);

  const clearDrawTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  // Persist user data cleanly to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SAVED_TICKETS, JSON.stringify(savedTickets));
    } catch {
      // Ignore storage quota issues
    }
  }, [savedTickets]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.FILTERS, JSON.stringify(filtersByGame));
    } catch {
      // Ignore
    }
  }, [filtersByGame]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CUSTOM_DRAWS, JSON.stringify(customDrawsByGame));
    } catch {
      // Ignore
    }
  }, [customDrawsByGame]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PERIOD_COUNT, JSON.stringify(loadedPeriodCount));
    } catch {
      // Ignore
    }
  }, [loadedPeriodCount]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearDrawTimers();
      soundEngine.stopBgmLoop();
    };
  }, [clearDrawTimers]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    const id = window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 2400);
    timersRef.current.push(id);
  }, []);

  const currentFilters = filtersByGame[game];

  // Combine user-imported draws at top + deterministic N-period archive
  const historicalDraws = useMemo(() => {
    const custom = customDrawsByGame[game] || [];
    const base = buildHistoricalArchive(game, loadedPeriodCount);
    return [...custom, ...base].slice(0, Math.max(loadedPeriodCount, custom.length));
  }, [game, loadedPeriodCount, customDrawsByGame]);

  // Pre-compute hot numbers for optional hot-number boost
  const historyAnalysis = useMemo(
    () => analyzeHistory(historicalDraws, game),
    [historicalDraws, game]
  );

  const isSaved = useCallback(
    (ticket: LotteryTicket) =>
      savedTickets.some(
        (t) =>
          t.game === ticket.game &&
          t.zone2 === ticket.zone2 &&
          t.zone1.join('-') === ticket.zone1.join('-')
      ),
    [savedTickets]
  );

  const handleStartGame = () => {
    soundEngine.unlockAndStartBgm();
    soundEngine.setBgmEnabled(bgmOn);
    soundEngine.setSfxEnabled(sfxOn);
    soundEngine.setVibrateEnabled(vibrateOn);
    soundEngine.playLeverPull();
    setScreen('PLAYING');
  };

  const handleSwitchGame = (nextGame: GameType) => {
    if (nextGame === game) return;
    clearDrawTimers();
    soundEngine.playClick();
    setGame(nextGame);
    setMachinePhase('IDLE');
    setCurrentBatch([]);
    setRevealedCount(0);
    setChuteBall(null);
    setRelaxedNotice(false);
  };

  const handleTriggerDraw = useCallback(() => {
    // If currently spinning/dispensing, tapping again completes reveal instantly!
    if (machinePhase === 'SPINNING' || machinePhase === 'DISPENSING') {
      if (currentBatch.length > 0) {
        clearDrawTimers();
        const lead = currentBatch[0];
        const totalBalls = game === 'power' ? 7 : 6;
        setRevealedCount(totalBalls);
        setChuteBall(
          game === 'power' && lead.zone2 !== null
            ? { num: lead.zone2, isSpecial: true }
            : { num: lead.zone1[5], isSpecial: false }
        );
        setMachinePhase('CELEBRATE');
        soundEngine.playDrawComplete();
      }
      return;
    }

    clearDrawTimers();
    soundEngine.unlockAndStartBgm();
    soundEngine.playLeverPull();

    const hotZ1 = historyAnalysis.hotZone1.map((h) => h.num);
    const hotZ2 = historyAnalysis.hotZone2.map((h) => h.num);

    const { tickets, relaxedWarning } = generateTickets(
      game,
      batchCount,
      currentFilters,
      hotZ1,
      hotZ2
    );

    setCurrentBatch(tickets);
    setRelaxedNotice(relaxedWarning);
    setRevealedCount(0);
    setChuteBall(null);
    setMachinePhase('SPINNING');

    // Rhythmic tumbling clicks during air-swirl spin
    for (let i = 0; i < 6; i++) {
      const tid = window.setTimeout(() => {
        soundEngine.playTumbleTick();
      }, 110 + i * 85);
      timersRef.current.push(tid);
    }

    const lead = tickets[0];
    const sequence: Array<{ num: number; isSpecial: boolean }> = lead.zone1.map((n) => ({
      num: n,
      isSpecial: false,
    }));
    if (game === 'power' && lead.zone2 !== null) {
      sequence.push({ num: lead.zone2, isSpecial: true });
    }

    const startDispenseMs = 640;
    const stepMs = 175;

    const dispenseStartId = window.setTimeout(() => {
      setMachinePhase('DISPENSING');
    }, startDispenseMs);
    timersRef.current.push(dispenseStartId);

    sequence.forEach((ball, idx) => {
      const id = window.setTimeout(() => {
        setRevealedCount(idx + 1);
        setChuteBall(ball);
        soundEngine.playBallPop(idx, ball.isSpecial);
      }, startDispenseMs + idx * stepMs);
      timersRef.current.push(id);
    });

    const finishMs = startDispenseMs + sequence.length * stepMs + 140;
    const finishId = window.setTimeout(() => {
      setMachinePhase('CELEBRATE');
      soundEngine.playDrawComplete();
    }, finishMs);
    timersRef.current.push(finishId);
  }, [
    machinePhase,
    currentBatch,
    clearDrawTimers,
    game,
    batchCount,
    currentFilters,
    historyAnalysis,
  ]);

  // Keyboard shortcut: Space triggers lottery draw when on playing screen and not typing in an input
  useEffect(() => {
    if (screen !== 'PLAYING') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (prizeModal) {
        if (e.key === 'Escape') setPrizeModal(null);
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        handleTriggerDraw();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, prizeModal, handleTriggerDraw]);

  const handleSaveTicket = (ticket: LotteryTicket) => {
    if (isSaved(ticket)) {
      showToast('這組號碼已經在收藏庫中囉！');
      return;
    }
    soundEngine.playSaveTicket();
    setSavedTickets((prev) => [ticket, ...prev]);
    showToast('已收藏到號碼庫！');
  };

  const handleSaveAllBatch = () => {
    const unsaved = currentBatch.filter((t) => !isSaved(t));
    if (unsaved.length === 0) {
      showToast('目前全部組數皆已收藏！');
      return;
    }
    soundEngine.playSaveTicket();
    setSavedTickets((prev) => [...unsaved, ...prev]);
    showToast(`已收藏 ${unsaved.length} 組號碼！`);
  };

  const handleQuickCheckTicket = (ticket: LotteryTicket) => {
    const checkN = Math.min(30, historicalDraws.length);
    const summary = checkTicketAgainstDraws(ticket, historicalDraws.slice(0, checkN));
    if (summary.totalWinningDraws > 0) {
      soundEngine.playPrizeWin();
    } else {
      soundEngine.playClick();
    }
    setPrizeModal({
      title: '即時快速對獎結果',
      subtitle: `已核對 ${GAME_CONFIG[game].name} 最近 ${checkN} 期開獎號碼`,
      summaries: [summary],
    });
  };

  const handleVirtualDrawCheck = () => {
    const gameTickets = savedTickets.filter((t) => t.game === game);
    if (gameTickets.length === 0) return;
    const vDraw = generateVirtualDraw(game, `模擬第 ${Math.floor(100 + Math.random() * 899)} 期`);
    const summaries = gameTickets.map((tk) => checkTicketAgainstDraws(tk, [vDraw]));
    const anyWin = summaries.some((s) => s.totalWinningDraws > 0);
    if (anyWin) {
      soundEngine.playPrizeWin();
    } else {
      soundEngine.playDrawComplete();
    }
    setPrizeModal({
      title: '模擬即時開獎對獎',
      subtitle: `已核對您收藏的 ${gameTickets.length} 組${GAME_CONFIG[game].name}號碼`,
      summaries,
      virtualDraw: vDraw,
    });
  };

  // Active filter summary string (clean unboxed text)
  const activeRuleSummary = useMemo(() => {
    const parts: string[] = [];
    if (currentFilters.enableSumRange) {
      parts.push(`總和 ${currentFilters.minSum}~${currentFilters.maxSum}`);
    }
    if (currentFilters.enableStrictDoubleConsecutive) parts.push('嚴格雙連號');
    if (currentFilters.oddEvenMode === 'no_extreme') parts.push('排除全奇偶');
    if (currentFilters.oddEvenMode === 'balanced') parts.push('奇偶 3:3/4:2/2:4');
    if (currentFilters.bigSmallMode === 'no_extreme') parts.push('排除全大小');
    if (currentFilters.bigSmallMode === 'balanced') parts.push('大小 3:3/4:2/2:4');
    if (currentFilters.enableSameLastDigit) parts.push('強制同尾');
    if (currentFilters.preferHotNumbers) parts.push('熱號加權');
    return parts.length > 0 ? parts.join(' · ') : '完全隨機（未啟用過濾條件）';
  }, [currentFilters]);

  if (screen === 'TITLE') {
    return (
      <>
        <TitleScreen
          selectedGame={game}
          onSelectGame={setGame}
          onStart={handleStartGame}
        />
        <LandscapeGuardOverlay />
      </>
    );
  }

  const isDrawing = machinePhase === 'SPINNING' || machinePhase === 'DISPENSING';
  const featuredTicket = currentBatch[0] || null;
  const savedCountForGame = savedTickets.filter((t) => t.game === game).length;

  // Render the Machine Playfield Column (always shown on Desktop left, or Mobile 'machine' tab)
  const machineColumn = (
    <div className="space-y-3.5">
      {/* Live 2D Pixel Canvas Lottery Tumbler */}
      <PixelMachineCanvas
        game={game}
        phase={machinePhase}
        revealedBall={chuteBall}
        onLeverClick={handleTriggerDraw}
      />

      {/* Primary Featured Ball Tray */}
      <div className="bg-[#FFFDF5] pixel-box p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#3E2A1E]">
            {featuredTicket
              ? `${GAME_CONFIG[game].name} 本次搖獎結果${currentBatch.length > 1 ? ` (第 1/${currentBatch.length} 組)` : ''}`
              : `${GAME_CONFIG[game].name} 開獎號碼槽`}
          </span>
          {featuredTicket && !isDrawing && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleQuickCheckTicket(featuredTicket)}
                className="min-h-[34px] px-2.5 bg-[#FCECC9] hover:bg-[#F5DFAD] text-[#3E2A1E] text-xs font-bold pixel-btn-sm flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <Trophy className="w-3.5 h-3.5" />
                快速對獎
              </button>
              <button
                type="button"
                onClick={() => handleSaveTicket(featuredTicket)}
                className={`min-h-[34px] px-2.5 text-xs font-bold pixel-btn-sm flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                  isSaved(featuredTicket)
                    ? 'bg-[#48A868] text-[#FFFDF7]'
                    : 'bg-[#F5B041] text-[#3E2A1E] hover:bg-[#F7BE5C]'
                }`}
              >
                {isSaved(featuredTicket) ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    已收藏
                  </>
                ) : (
                  <>
                    <Bookmark className="w-3.5 h-3.5" />
                    收藏
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        <TicketBallRow
          game={game}
          zone1={featuredTicket ? featuredTicket.zone1 : []}
          zone2={featuredTicket ? featuredTicket.zone2 : null}
          revealedCount={featuredTicket ? revealedCount : 0}
          size="md"
          stats={featuredTicket && !isDrawing ? featuredTicket.stats : undefined}
          showStats={Boolean(featuredTicket && !isDrawing)}
        />

        {relaxedNotice && (
          <p className="text-[11px] text-[#B84B39] font-body">
            提醒：部分自訂總和區間過窄，系統已自動放寬條件以確保順利出號。
          </p>
        )}
      </div>

      {/* Primary Tactile Pull-Lever CTA Button */}
      <button
        type="button"
        onClick={handleTriggerDraw}
        className={`w-full min-h-[54px] px-5 py-3 font-bold text-base tracking-wide pixel-btn flex items-center justify-center gap-2 cursor-pointer ${
          isDrawing
            ? 'bg-[#F5DFAD] text-[#3E2A1E]'
            : game === 'power'
              ? 'bg-[#E85D4A] hover:bg-[#EF6B59] text-[#FFFDF7]'
              : 'bg-[#48A868] hover:bg-[#52B874] text-[#FFFDF7]'
        }`}
      >
        <Sparkles className="w-5 h-5" />
        {isDrawing
          ? '搖獎中… 點擊立即開出'
          : batchCount > 1
            ? `拉桿搖出 ${batchCount} 組幸運號！`
            : '拉桿搖出幸運號！'}
      </button>

      {/* Active Rules Inline Summary (clean unboxed text + quick jump on mobile) */}
      <div className="flex items-center justify-between gap-2 px-1 text-xs text-[#6B503B] font-body">
        <span className="truncate">規則：{activeRuleSummary}</span>
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setMobileTab('rules');
            setDesktopSideTab('rules');
          }}
          className="text-[#B84B39] font-bold underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          調整
        </button>
      </div>

      {/* Multi-Ticket Batch Output (when batchCount > 1 and finished dispensing) */}
      {currentBatch.length > 1 && !isDrawing && (
        <div className="bg-[#FFFDF5] pixel-box p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-[#E6D6B8]">
            <span className="text-xs font-bold text-[#3E2A1E] tabular-nums">
              本次同批精華選號（共 {currentBatch.length} 組，不重複）
            </span>
            <button
              type="button"
              onClick={handleSaveAllBatch}
              className="min-h-[34px] px-2.5 bg-[#48A868] text-[#FFFDF7] text-xs font-bold pixel-btn-sm whitespace-nowrap cursor-pointer"
            >
              全部收藏
            </button>
          </div>
          <div className="divide-y-2 divide-[#EFE2C6] max-h-[280px] overflow-y-auto pr-1">
            {currentBatch.map((tk, idx) => (
              <div key={tk.id} className="py-2.5 flex items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="text-[11px] font-bold text-[#7D5E46] tabular-nums">
                    第 {String(idx + 1).padStart(2, '0')} 組
                  </div>
                  <TicketBallRow
                    game={tk.game}
                    zone1={tk.zone1}
                    zone2={tk.zone2}
                    size="sm"
                    stats={tk.stats}
                    showStats
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleSaveTicket(tk)}
                  aria-label="收藏此組號碼"
                  className={`min-w-[38px] min-h-[38px] shrink-0 flex items-center justify-center pixel-btn-sm cursor-pointer ${
                    isSaved(tk)
                      ? 'bg-[#48A868] text-[#FFFDF7]'
                      : 'bg-[#FCECC9] text-[#3E2A1E] hover:bg-[#F5B041]'
                  }`}
                >
                  {isSaved(tk) ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  // Side / Tab Content Renderer
  const renderPanelContent = (tab: DesktopSideTab) => {
    if (tab === 'rules') {
      return (
        <FilterPanel
          game={game}
          filters={currentFilters}
          batchCount={batchCount}
          onChangeFilters={(next) =>
            setFiltersByGame((prev) => ({ ...prev, [game]: next }))
          }
          onChangeBatchCount={setBatchCount}
          onResetDefaults={() => {
            setFiltersByGame((prev) => ({
              ...prev,
              [game]: { ...GAME_CONFIG[game].defaultFilters },
            }));
            showToast(`已恢復${GAME_CONFIG[game].name}計畫預設精華池規則`);
          }}
        />
      );
    }

    if (tab === 'history') {
      return (
        <HistoryAnalysisPanel
          game={game}
          draws={historicalDraws}
          loadedPeriodCount={loadedPeriodCount}
          onChangePeriodCount={setLoadedPeriodCount}
          onImportDraws={(customDraws) => {
            setCustomDrawsByGame((prev) => ({
              ...prev,
              [game]: [...customDraws, ...(prev[game] || [])],
            }));
            showToast(`已匯入 ${customDraws.length} 期獎號`);
          }}
          onApplyHotBoost={() => {
            setFiltersByGame((prev) => ({
              ...prev,
              [game]: { ...prev[game], preferHotNumbers: true },
            }));
            showToast('已開啟「幸運熱號加權」！');
            setMobileTab('machine');
          }}
        />
      );
    }

    return (
      <VaultAndCheckPanel
        game={game}
        filters={currentFilters}
        savedTickets={savedTickets}
        draws={historicalDraws}
        onSaveManualTicket={(tk) => {
          setSavedTickets((prev) => [tk, ...prev]);
          showToast('已儲存自選幸運號碼！');
        }}
        onDeleteTicket={(id) => {
          setSavedTickets((prev) => prev.filter((t) => t.id !== id));
        }}
        onVirtualDrawCheck={handleVirtualDrawCheck}
        onShowPrizeSummary={(summaries, periodsN) => {
          setPrizeModal({
            title: `近 ${periodsN} 期對獎總覽`,
            subtitle: `已核對 ${summaries.length} 組收藏的${GAME_CONFIG[game].name}號碼`,
            summaries,
          });
        }}
      />
    );
  };

  return (
    <div className="min-h-dvh w-full bg-pixel-cozy flex flex-col">
      {/* Compact Game HUD Header (48px height, keeps mobile sticky budget well under 15%) */}
      <header className="sticky top-0 z-30 h-12 bg-[#3E2A1E] text-[#FFFDF7] border-b-[3px] border-[#261810] px-2.5 sm:px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              clearDrawTimers();
              soundEngine.playClick();
              setScreen('TITLE');
            }}
            aria-label="回到標題畫面"
            className="w-9 h-9 bg-[#5C412D] hover:bg-[#705038] flex items-center justify-center border-2 border-[#261810] shrink-0 cursor-pointer"
          >
            <Home className="w-4 h-4 text-[#FFE082]" />
          </button>

          {/* Compact Game Switcher */}
          <div className="flex items-center bg-[#2A1C14] p-0.5 border-2 border-[#5C412D]">
            <button
              type="button"
              onClick={() => handleSwitchGame('power')}
              className={`h-7 px-2.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                game === 'power'
                  ? 'bg-[#E85D4A] text-[#FFFDF7]'
                  : 'text-[#D6C2A1] hover:text-[#FFFDF7]'
              }`}
            >
              威力彩
            </button>
            <button
              type="button"
              onClick={() => handleSwitchGame('lotto')}
              className={`h-7 px-2.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                game === 'lotto'
                  ? 'bg-[#48A868] text-[#FFFDF7]'
                  : 'text-[#D6C2A1] hover:text-[#FFFDF7]'
              }`}
            >
              大樂透
            </button>
          </div>
        </div>

        {/* Audio & Haptic Quick Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              const next = !bgmOn;
              setBgmOn(next);
              soundEngine.setBgmEnabled(next);
              soundEngine.playToggle(next);
            }}
            aria-label={bgmOn ? '關閉背景音樂' : '開啟背景音樂'}
            title="背景音樂"
            className={`w-9 h-9 flex items-center justify-center border-2 border-[#261810] cursor-pointer ${
              bgmOn ? 'bg-[#F5B041] text-[#3E2A1E]' : 'bg-[#5C412D] text-[#A8927B]'
            }`}
          >
            <Music className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !sfxOn;
              setSfxOn(next);
              soundEngine.setSfxEnabled(next);
              if (next) soundEngine.playToggle(true);
            }}
            aria-label={sfxOn ? '關閉音效' : '開啟音效'}
            title="搖獎音效"
            className={`w-9 h-9 flex items-center justify-center border-2 border-[#261810] cursor-pointer ${
              sfxOn ? 'bg-[#48A868] text-[#FFFDF7]' : 'bg-[#5C412D] text-[#A8927B]'
            }`}
          >
            {sfxOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !vibrateOn;
              setVibrateOn(next);
              soundEngine.setVibrateEnabled(next);
              if (next) soundEngine.vibrate(25);
            }}
            aria-label={vibrateOn ? '關閉震動回饋' : '開啟震動回饋'}
            title="震動回饋"
            className={`w-9 h-9 flex items-center justify-center border-2 border-[#261810] cursor-pointer ${
              vibrateOn ? 'bg-[#7EC8E3] text-[#3E2A1E]' : 'bg-[#5C412D] text-[#A8927B]'
            }`}
          >
            <Smartphone className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Responsive Workspace */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-3 sm:px-5 pt-4 pb-20 lg:pb-8">
        {/* Desktop 2-Column Studio Layout */}
        <div className="hidden lg:grid lg:grid-cols-[410px_1fr] lg:gap-6 items-start">
          <div className="sticky top-16">{machineColumn}</div>
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'rules', label: '精華條件', icon: SlidersHorizontal },
                { id: 'history', label: `歷史分析 (${historicalDraws.length}期)`, icon: BarChart3 },
                { id: 'vault', label: `號碼庫與對獎 (${savedCountForGame})`, icon: BookmarkCheck },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = desktopSideTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setDesktopSideTab(tab.id as DesktopSideTab);
                    }}
                    className={`min-h-[46px] px-3 py-2 text-sm font-bold pixel-btn-sm flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#F5B041] text-[#3E2A1E]'
                        : 'bg-[#FFFDF5] text-[#5C412D] hover:bg-[#FCECC9]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>
            {renderPanelContent(desktopSideTab)}
          </div>
        </div>

        {/* Mobile Portrait Single-Column Thumb-Zone Layout */}
        <div className="lg:hidden max-w-md mx-auto">
          {mobileTab === 'machine' && machineColumn}
          {mobileTab === 'rules' && renderPanelContent('rules')}
          {mobileTab === 'history' && renderPanelContent('history')}
          {mobileTab === 'vault' && renderPanelContent('vault')}
        </div>
      </main>

      {/* Mobile Fixed Bottom Pixel Tab Bar (56px height) */}
      <nav
        aria-label="主功能選單"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-[#FFFDF5] border-t-[3px] border-[#3E2A1E] grid grid-cols-4"
      >
        {[
          { id: 'machine', label: '搖獎機', icon: Sparkles },
          { id: 'rules', label: '精華規則', icon: SlidersHorizontal },
          { id: 'history', label: '歷史分析', icon: BarChart3 },
          { id: 'vault', label: `對獎(${savedCountForGame})`, icon: BookmarkCheck },
        ].map((item) => {
          const Icon = item.icon;
          const active = mobileTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setMobileTab(item.id as MobileTab);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] transition-colors cursor-pointer ${
                active
                  ? 'bg-[#F5B041] text-[#3E2A1E] font-bold'
                  : 'text-[#6B503B] hover:bg-[#FCECC9]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] leading-none whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Subtle Floating Toast Feedback */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-16 lg:bottom-6 left-1/2 -translate-x-1/2 z-40 px-4 py-2 bg-[#3E2A1E] text-[#FFFDF7] text-xs font-bold border-2 border-[#F5B041] shadow-md whitespace-nowrap"
        >
          {toastMsg}
        </div>
      )}

      {/* Celebratory Prize Check Modal */}
      {prizeModal && (
        <PrizeModal
          title={prizeModal.title}
          subtitle={prizeModal.subtitle}
          summaries={prizeModal.summaries}
          virtualDraw={prizeModal.virtualDraw}
          onClose={() => setPrizeModal(null)}
        />
      )}

      {/* Mobile Landscape Rotate-Back-to-Portrait Prompt */}
      <LandscapeGuardOverlay />
    </div>
  );
}
