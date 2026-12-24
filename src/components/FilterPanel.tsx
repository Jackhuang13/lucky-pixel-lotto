import React from 'react';
import { FilterOptions, GameType } from '../types/lottery';
import { GAME_CONFIG } from '../engine/lotteryEngine';
import { RotateCcw, Check } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';

interface FilterPanelProps {
  game: GameType;
  filters: FilterOptions;
  batchCount: number;
  onChangeFilters: (next: FilterOptions) => void;
  onChangeBatchCount: (count: number) => void;
  onResetDefaults: () => void;
}

export const FilterPanel: React.FC<FilterPanelProps> = ({
  game,
  filters,
  batchCount,
  onChangeFilters,
  onChangeBatchCount,
  onResetDefaults,
}) => {
  const cfg = GAME_CONFIG[game];
  const maxPossibleSum = game === 'power' ? 213 : 279; // 33+..+38 = 213, 44+..+49 = 279

  const toggleBool = (key: 'enableSumRange' | 'enableStrictDoubleConsecutive' | 'enableSameLastDigit' | 'preferHotNumbers') => {
    const nextVal = !filters[key];
    soundEngine.playToggle(nextVal);
    onChangeFilters({ ...filters, [key]: nextVal });
  };

  const renderCheckRow = (
    checked: boolean,
    onToggle: () => void,
    title: string,
    desc: string,
    extra?: React.ReactNode
  ) => (
    <div className="py-3 border-b-2 border-[#E6D6B8] last:border-b-0">
      <div className="flex items-start gap-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={checked}
          onClick={onToggle}
          className={`mt-0.5 shrink-0 w-11 h-11 flex items-center justify-center pixel-btn-sm cursor-pointer ${
            checked
              ? 'bg-[#48A868] text-[#FFFDF7]'
              : 'bg-[#FFFDF7] text-transparent hover:bg-[#F7EBD2]'
          }`}
        >
          <Check className="w-5 h-5 stroke-[3]" />
        </button>
        <div className="flex-1 min-w-0">
          <button
            type="button"
            onClick={onToggle}
            className="text-left w-full cursor-pointer"
          >
            <div className="text-sm font-bold text-[#3E2A1E]">{title}</div>
            <div className="text-xs text-[#6B503B] font-body mt-0.5 leading-relaxed">{desc}</div>
          </button>
          {extra && <div className="mt-2.5">{extra}</div>}
        </div>
      </div>
    </div>
  );

  return (
    <div className="bg-[#FFFDF5] pixel-box p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-[#3E2A1E]">
        <div>
          <h2 className="text-base font-bold text-[#3E2A1E]">精華池過濾條件</h2>
          <p className="text-xs text-[#7D5E46] font-body">
            拒絕採樣演算法 · 勾選欲啟用的統計規則
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onResetDefaults();
          }}
          className="min-h-[44px] min-w-[44px] px-3 py-1.5 bg-[#FCECC9] hover:bg-[#F5DFAD] text-[#3E2A1E] text-xs font-bold pixel-btn-sm flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          計畫預設
        </button>
      </div>

      {/* Batch Count Selector */}
      <div className="py-2 border-b-2 border-[#E6D6B8]">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-bold text-[#3E2A1E]">每次搖獎產生組數</span>
          <span className="text-xs text-[#7D5E46] font-body tabular-nums">同批次不重複</span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {[1, 3, 5, 8].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onChangeBatchCount(n);
              }}
              className={`min-h-[44px] font-bold text-sm tabular-nums pixel-btn-sm cursor-pointer ${
                batchCount === n
                  ? 'bg-[#F5B041] text-[#3E2A1E]'
                  : 'bg-[#FFFDF7] text-[#5C412D] hover:bg-[#FCECC9]'
              }`}
            >
              {n} 組
            </button>
          ))}
        </div>
      </div>

      {/* Rule 1: Sum Range */}
      {renderCheckRow(
        filters.enableSumRange,
        () => toggleBool('enableSumRange'),
        `總和數區間（建議 ${cfg.essenceMinSum}～${cfg.essenceMaxSum}）`,
        '第一區 6 碼總和須落在指定區間內，過濾極端偏低或偏高組合。',
        filters.enableSumRange && (
          <div className="flex items-center gap-2 font-body text-xs tabular-nums">
            <label className="flex items-center gap-1.5 bg-[#F6E9CE] px-2.5 py-1.5 border-2 border-[#3E2A1E]">
              <span>下限</span>
              <input
                type="number"
                min={21}
                max={maxPossibleSum - 5}
                value={filters.minSum}
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    minSum: Math.max(21, Math.min(maxPossibleSum, Number(e.target.value) || 21)),
                  })
                }
                className="w-16 min-h-[44px] bg-[#FFFDF7] border border-[#3E2A1E] px-1 py-1 text-center font-bold text-[#3E2A1E]"
              />
            </label>
            <span className="font-bold text-[#3E2A1E]">～</span>
            <label className="flex items-center gap-1.5 bg-[#F6E9CE] px-2.5 py-1 border-2 border-[#3E2A1E]">
              <span>上限</span>
              <input
                type="number"
                min={26}
                max={maxPossibleSum}
                value={filters.maxSum}
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    maxSum: Math.max(26, Math.min(maxPossibleSum, Number(e.target.value) || maxPossibleSum)),
                  })
                }
                className="w-16 min-h-[44px] bg-[#FFFDF7] border border-[#3E2A1E] px-1 py-1 text-center font-bold text-[#3E2A1E]"
              />
            </label>
          </div>
        )
      )}

      {/* Rule 2: Strict Double Consecutive */}
      {renderCheckRow(
        filters.enableStrictDoubleConsecutive,
        () => toggleBool('enableStrictDoubleConsecutive'),
        '嚴格雙連號（排除 3 連號以上）',
        '必須包含雙連號（如 12、13），且最大連續長度剛好為 2。'
      )}

      {/* Rule 3: Odd/Even Ratio */}
      <div className="py-3 border-b-2 border-[#E6D6B8]">
        <div className="text-sm font-bold text-[#3E2A1E]">奇偶比篩選</div>
        <div className="text-xs text-[#6B503B] font-body mt-0.5 mb-2">
          控制奇數與偶數分佈（威力彩計畫預設排除 6:0/0:6；大樂透預設精華比）。
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: 'any', label: '不限制' },
            { id: 'no_extreme', label: '排除全奇偶' },
            { id: 'balanced', label: '3:3 / 4:2 / 2:4' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onChangeFilters({
                  ...filters,
                  oddEvenMode: opt.id as FilterOptions['oddEvenMode'],
                });
              }}
              className={`min-h-[44px] px-2 py-1 text-xs font-bold pixel-btn-sm whitespace-nowrap cursor-pointer ${
                filters.oddEvenMode === opt.id
                  ? 'bg-[#48A868] text-[#FFFDF7]'
                  : 'bg-[#FFFDF7] text-[#5C412D] hover:bg-[#FCECC9]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Rule 4: Big/Small Ratio */}
      <div className="py-3 border-b-2 border-[#E6D6B8]">
        <div className="text-sm font-bold text-[#3E2A1E]">
          大小比篩選（小 1~{cfg.bigThreshold - 1} / 大 {cfg.bigThreshold}~{cfg.zone1Max}）
        </div>
        <div className="text-xs text-[#6B503B] font-body mt-0.5 mb-2">
          平衡高低號碼區段，避免號碼過度集中於單一區間。
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: 'any', label: '不限制' },
            { id: 'no_extreme', label: '排除全大小' },
            { id: 'balanced', label: '3:3 / 4:2 / 2:4' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onChangeFilters({
                  ...filters,
                  bigSmallMode: opt.id as FilterOptions['bigSmallMode'],
                });
              }}
              className={`min-h-[44px] px-2 py-1 text-xs font-bold pixel-btn-sm whitespace-nowrap cursor-pointer ${
                filters.bigSmallMode === opt.id
                  ? 'bg-[#48A868] text-[#FFFDF7]'
                  : 'bg-[#FFFDF7] text-[#5C412D] hover:bg-[#FCECC9]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Rule 5: Same Last Digit */}
      {renderCheckRow(
        filters.enableSameLastDigit,
        () => toggleBool('enableSameLastDigit'),
        '強制同尾數（至少 1 組重複個位數）',
        '6 碼個位數至少有兩碼相同（如 04、14），為大樂透精華池預設規則。'
      )}

      {/* Rule 6: Prefer Hot Numbers from History */}
      {renderCheckRow(
        filters.preferHotNumbers,
        () => toggleBool('preferHotNumbers'),
        '幸運熱號加權（連動歷史分析）',
        '根據目前載入的 N 期歷史獎號，適度提高熱門號被抽中的機率。'
      )}
    </div>
  );
};
