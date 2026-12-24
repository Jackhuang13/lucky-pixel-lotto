export type GameType = 'power' | 'lotto';

export interface FilterOptions {
  enableSumRange: boolean;
  minSum: number;
  maxSum: number;
  enableStrictDoubleConsecutive: boolean;
  oddEvenMode: 'any' | 'no_extreme' | 'balanced'; // no_extreme: exclude 6:0 & 0:6; balanced: 3:3, 4:2, 2:4
  bigSmallMode: 'any' | 'no_extreme' | 'balanced'; // balanced: 3:3, 4:2, 2:4
  enableSameLastDigit: boolean;
  preferHotNumbers: boolean;
}

export interface TicketStats {
  sum: number;
  odd: number;
  even: number;
  big: number;
  small: number;
  maxConsecutive: number;
  hasSameLastDigit: boolean;
}

export interface LotteryTicket {
  id: string;
  game: GameType;
  zone1: number[]; // 6 sorted unique numbers
  zone2: number | null; // 1~8 for power; null for lotto
  createdAt: number;
  label?: string;
  source: 'machine' | 'manual';
  stats: TicketStats;
}

export interface HistoricalDraw {
  period: string; // e.g., "115000102"
  date: string; // e.g., "2026-12-21"
  game: GameType;
  zone1: number[]; // 6 sorted numbers
  zone2: number; // Zone 2 (1~8) for Power; Special Number (1~49, unique from zone1) for Lotto
}

export interface PrizeTierInfo {
  tier: string; // e.g., "頭獎", "陸獎", "普獎"
  rank: number; // 1 (highest) to 10 (lowest)
  estimatedPrize: number; // NT$
  description: string;
}

export interface SingleDrawMatchResult {
  draw: HistoricalDraw;
  matchedZone1: number[];
  matchedZone2: boolean;
  prize: PrizeTierInfo | null;
}

export interface TicketCheckSummary {
  ticket: LotteryTicket;
  periodsChecked: number;
  matches: SingleDrawMatchResult[];
  tierCounts: Record<string, { count: number; rank: number; estimatedTotal: number }>;
  totalWinningDraws: number;
  totalEstimatedPrize: number;
  bestPrize: PrizeTierInfo | null;
}

export interface NumberFrequency {
  num: number;
  count: number;
  rate: number;
}

export interface HistoryAnalysis {
  periodCount: number;
  zone1Freq: NumberFrequency[];
  zone2Freq: NumberFrequency[];
  hotZone1: NumberFrequency[];
  coldZone1: NumberFrequency[];
  hotZone2: NumberFrequency[];
  averageSum: number;
  essencePoolMatchRate: number;
  strictDoubleConsecutiveRate: number;
  sameLastDigitRate: number;
  oddEvenDist: Array<{ label: string; count: number; pct: number }>;
  bigSmallDist: Array<{ label: string; count: number; pct: number }>;
  sumBuckets: Array<{ label: string; count: number; isEssence: boolean }>;
}
