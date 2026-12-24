import React, { useMemo, useState } from 'react';
import { GameType, HistoricalDraw } from '../types/lottery';
import { analyzeHistory, GAME_CONFIG, padNum } from '../engine/lotteryEngine';
import { MAX_IMPORT_CHARS, parseImportedDraws } from '../data/historicalDraws';
import { soundEngine } from '../audio/soundEngine';
import { TicketBallRow } from './TicketBallRow';
import { Upload, Sparkles, ChevronDown, ChevronUp, X } from 'lucide-react';

interface HistoryAnalysisPanelProps {
  game: GameType;
  draws: HistoricalDraw[];
  loadedPeriodCount: number;
  onChangePeriodCount: (count: number) => void;
  onImportDraws: (customDraws: HistoricalDraw[]) => void;
  onApplyHotBoost: () => void;
}

export const HistoryAnalysisPanel: React.FC<HistoryAnalysisPanelProps> = ({
  game,
  draws,
  loadedPeriodCount,
  onChangePeriodCount,
  onImportDraws,
  onApplyHotBoost,
}) => {
  const cfg = GAME_CONFIG[game];
  const [customN, setCustomN] = useState(String(loadedPeriodCount));
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const [showAllRows, setShowAllRows] = useState(false);

  const analysis = useMemo(() => analyzeHistory(draws, game), [draws, game]);
  const maxBucket = Math.max(1, ...analysis.sumBuckets.map((b) => b.count));

  const handleLoadN = (n: number) => {
    const clamped = Math.max(5, Math.min(200, Math.floor(n)));
    soundEngine.playClick();
    setCustomN(String(clamped));
    onChangePeriodCount(clamped);
  };

  const handleImportSubmit = () => {
    const { draws: parsed, errors, truncated } = parseImportedDraws(importText, game);
    if (parsed.length === 0) {
      setImportFeedback(`格式不符，請每行輸入 7 個數字（第一區 6 碼 + ${game === 'power' ? '第二區 1 碼' : '特別號 1 碼'}）。`);
      return;
    }
    soundEngine.playSaveTicket();
    onImportDraws(parsed);
    setImportText('');
    const notes: string[] = [];
    if (errors > 0) notes.push(`略過 ${errors} 行無效資料`);
    if (truncated) notes.push('超過單次上限已自動截斷');
    setImportFeedback(`已成功載入 ${parsed.length} 期獎號${notes.length > 0 ? `（${notes.join('，')}）` : ''}！`);
  };

  const visibleDraws = showAllRows ? draws : draws.slice(0, 12);

  return (
    <div className="space-y-4">
      {/* Period Count Loader */}
      <div className="bg-[#FFFDF5] pixel-box p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-[#3E2A1E]">
          <div>
            <h2 className="text-base font-bold text-[#3E2A1E]">歷史開獎載入與幸運分析</h2>
            <p className="text-xs text-[#7D5E46] font-body tabular-nums">
              目前分析 {cfg.name} 最近 {draws.length} 期開獎資料
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowImport((v) => !v);
            }}
            className="min-h-[44px] min-w-[44px] px-3 py-1.5 bg-[#FCECC9] hover:bg-[#F5DFAD] text-[#3E2A1E] text-xs font-bold pixel-btn-sm flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            匯入獎號
          </button>
        </div>

        {/* Preset N period buttons + custom input */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-[#5C412D]">載入歷史期數 N：</div>
          <div className="grid grid-cols-5 gap-1.5">
            {[10, 20, 30, 50, 100].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => handleLoadN(n)}
                className={`min-h-[44px] text-xs font-bold tabular-nums pixel-btn-sm cursor-pointer ${
                  loadedPeriodCount === n
                    ? 'bg-[#E85D4A] text-[#FFFDF7]'
                    : 'bg-[#FFFDF7] text-[#3E2A1E] hover:bg-[#FCECC9]'
                }`}
              >
                {n}期
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 pt-1">
            <label className="text-xs text-[#6B503B] font-body shrink-0">自訂期數 (5~200)：</label>
            <input
              type="number"
              min={5}
              max={200}
              value={customN}
              onChange={(e) => setCustomN(e.target.value)}
              className="w-20 min-h-[44px] bg-[#FFFDF7] border-2 border-[#3E2A1E] px-2 text-sm font-bold text-center tabular-nums"
            />
            <button
              type="button"
              onClick={() => handleLoadN(Number(customN) || 30)}
              className="min-h-[44px] px-3 bg-[#F5B041] text-[#3E2A1E] text-xs font-bold pixel-btn-sm whitespace-nowrap cursor-pointer"
            >
              套用載入
            </button>
          </div>
        </div>

        {/* Collapsible Custom Historical Import */}
        {showImport && (
          <div className="p-3 bg-[#F6E9CE] border-2 border-[#3E2A1E] space-y-2">
            <div className="text-xs font-bold text-[#3E2A1E]">
              貼上真實開獎號碼（每行一期，例：115000103, 04, 11, 12, 19, 27, 35, 06）
            </div>
            <textarea
              rows={3}
              maxLength={MAX_IMPORT_CHARS}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={
                game === 'power'
                  ? '04 11 12 19 27 35 + 06\n02 09 15 16 28 33 + 03'
                  : '05 12 18 25 33 44 + 09'
              }
              className="w-full bg-[#FFFDF7] border-2 border-[#3E2A1E] p-2 text-xs font-mono text-[#3E2A1E]"
            />
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleImportSubmit}
                className="min-h-[44px] px-4 bg-[#48A868] text-[#FFFDF7] text-xs font-bold pixel-btn-sm cursor-pointer"
              >
                加入至歷史庫頂端
              </button>
              {importFeedback && (
                <div
                  role="alert"
                  className="flex items-center justify-between gap-2 pl-3 pr-1 py-1 bg-[#FFFDF5] border-2 border-[#3E2A1E] text-xs text-[#3E2A1E] font-body"
                >
                  <span>{importFeedback}</span>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setImportFeedback(null);
                    }}
                    aria-label="關閉匯入提示"
                    className="min-w-[44px] min-h-[44px] shrink-0 flex items-center justify-center text-[#3E2A1E] hover:bg-[#FCECC9] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Lucky Analysis Stats */}
      <div className="bg-[#FFFDF5] pixel-box p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#3E2A1E]">幸運數據統計（近 {analysis.periodCount} 期）</h3>
          <button
            type="button"
            onClick={() => {
              soundEngine.playToggle(true);
              onApplyHotBoost();
            }}
            className="min-h-[44px] px-3 bg-[#F5B041] text-[#3E2A1E] text-xs font-bold pixel-btn-sm flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            啟用熱號加權
          </button>
        </div>

        {/* Key Numeric Metrics - Clean Unboxed Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 pb-3 border-b-2 border-[#E6D6B8] tabular-nums">
          <div>
            <div className="text-xs text-[#7D5E46] font-body">平均總和</div>
            <div className="text-xl font-bold text-[#3E2A1E]">{analysis.averageSum}</div>
          </div>
          <div>
            <div className="text-xs text-[#7D5E46] font-body">雙連號出現率</div>
            <div className="text-xl font-bold text-[#3E2A1E]">{analysis.strictDoubleConsecutiveRate}%</div>
          </div>
          <div>
            <div className="text-xs text-[#7D5E46] font-body">同尾數出現率</div>
            <div className="text-xl font-bold text-[#3E2A1E]">{analysis.sameLastDigitRate}%</div>
          </div>
          <div>
            <div className="text-xs text-[#7D5E46] font-body">精華池命中率</div>
            <div className="text-xl font-bold text-[#48A868]">{analysis.essencePoolMatchRate}%</div>
          </div>
        </div>

        {/* Hot & Cold Zone 1 Balls */}
        <div className="space-y-3">
          <div>
            <div className="text-xs font-bold text-[#3E2A1E] mb-1.5">
              第一區熱門號（出現次數最多）
            </div>
            <div className="flex flex-wrap gap-2">
              {analysis.hotZone1.map((item) => (
                <div key={item.num} className="flex flex-col items-center">
                  <div className="w-9 h-9 bg-[#FFD166] text-[#3E2A1E] font-bold text-sm flex items-center justify-center pixel-box-sm tabular-nums">
                    {padNum(item.num)}
                  </div>
                  <span className="text-[11px] text-[#7D5E46] font-body tabular-nums mt-0.5">
                    {item.count}次
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-bold text-[#3E2A1E] mb-1.5">
              第一區冷門號（久未開出）
            </div>
            <div className="flex flex-wrap gap-2">
              {analysis.coldZone1.map((item) => (
                <div key={item.num} className="flex flex-col items-center">
                  <div className="w-9 h-9 bg-[#DCEFF5] text-[#3E2A1E] font-bold text-sm flex items-center justify-center pixel-box-sm tabular-nums">
                    {padNum(item.num)}
                  </div>
                  <span className="text-[11px] text-[#7D5E46] font-body tabular-nums mt-0.5">
                    {item.count}次
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-bold text-[#3E2A1E] mb-1.5">
              {game === 'power' ? '第二區熱門特別球 (01~08)' : '熱門特別號'}
            </div>
            <div className="flex flex-wrap gap-2">
              {analysis.hotZone2.map((item) => (
                <div key={item.num} className="flex flex-col items-center">
                  <div className="w-9 h-9 bg-[#E85D4A] text-[#FFFDF7] font-bold text-sm flex items-center justify-center pixel-box-sm tabular-nums">
                    {padNum(item.num)}
                  </div>
                  <span className="text-[11px] text-[#7D5E46] font-body tabular-nums mt-0.5">
                    {item.count}次
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sum Distribution Bar Chart */}
        <div className="pt-2 border-t-2 border-[#E6D6B8] space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#3E2A1E]">總和數區間分佈</span>
            <span className="text-[#48A868] font-body font-bold">綠條＝精華區間</span>
          </div>
          <div className="space-y-1.5">
            {analysis.sumBuckets.map((b) => {
              const widthPct = Math.max(4, Math.round((b.count / maxBucket) * 100));
              return (
                <div key={b.label} className="flex items-center gap-2 text-xs tabular-nums">
                  <span className="w-16 shrink-0 text-[#5C412D] font-bold">{b.label}</span>
                  <div className="flex-1 h-5 bg-[#EFE2C6] border-2 border-[#3E2A1E] relative overflow-hidden">
                    <div
                      className={`h-full ${b.isEssence ? 'bg-[#48A868]' : 'bg-[#D6A868]'}`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <span className="w-10 text-right text-[#3E2A1E] font-bold">{b.count}期</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Odd/Even & Big/Small Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t-2 border-[#E6D6B8]">
          <div>
            <div className="text-xs font-bold text-[#3E2A1E] mb-1.5">奇偶比 Top 分佈</div>
            <div className="space-y-1 text-xs font-body tabular-nums text-[#5C412D]">
              {analysis.oddEvenDist.slice(0, 4).map((d) => (
                <div key={d.label} className="flex items-center justify-between">
                  <span>奇偶 {d.label}</span>
                  <span className="font-bold text-[#3E2A1E]">
                    {d.count} 期 · {d.pct}%
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="text-xs font-bold text-[#3E2A1E] mb-1.5">大小比 Top 分佈</div>
            <div className="space-y-1 text-xs font-body tabular-nums text-[#5C412D]">
              {analysis.bigSmallDist.slice(0, 4).map((d) => (
                <div key={d.label} className="flex items-center justify-between">
                  <span>大小 {d.label}</span>
                  <span className="font-bold text-[#3E2A1E]">
                    {d.count} 期 · {d.pct}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Historical Draws List */}
      <div className="bg-[#FFFDF5] pixel-box p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#3E2A1E]">歷史開獎記錄（最新在頂部）</h3>
          <span className="text-xs text-[#7D5E46] tabular-nums">共 {draws.length} 期</span>
        </div>

        <div className="divide-y-2 divide-[#E6D6B8]">
          {visibleDraws.map((draw, idx) => (
            <div key={`${draw.period}-${draw.date}-${idx}`} className="py-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#7D5E46] font-body tabular-nums">
                <span className="font-bold text-[#3E2A1E]">第 {draw.period} 期</span>
                <span>{draw.date}</span>
              </div>
              <TicketBallRow
                game={game}
                zone1={draw.zone1}
                zone2={draw.zone2}
                size="sm"
              />
            </div>
          ))}
        </div>

        {draws.length > 12 && (
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowAllRows((v) => !v);
            }}
            className="w-full min-h-[44px] bg-[#FCECC9] hover:bg-[#F5DFAD] text-[#3E2A1E] text-xs font-bold pixel-btn-sm flex items-center justify-center gap-1 cursor-pointer"
          >
            {showAllRows ? (
              <>
                <ChevronUp className="w-4 h-4" />
                收合歷史列表
              </>
            ) : (
              <>
                <ChevronDown className="w-4 h-4" />
                展開全部 {draws.length} 期開獎記錄
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
};
