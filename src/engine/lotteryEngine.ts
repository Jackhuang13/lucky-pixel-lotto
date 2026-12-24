import {
  FilterOptions,
  GameType,
  HistoricalDraw,
  HistoryAnalysis,
  LotteryTicket,
  NumberFrequency,
  PrizeTierInfo,
  SingleDrawMatchResult,
  TicketCheckSummary,
  TicketStats,
} from '../types/lottery';

export const GAME_CONFIG: Record<
  GameType,
  {
    name: string;
    shortName: string;
    zone1Max: number;
    zone1Count: number;
    zone2Max: number;
    hasZone2InTicket: boolean;
    bigThreshold: number; // numbers >= bigThreshold are "大"
    defaultFilters: FilterOptions;
    essenceMinSum: number;
    essenceMaxSum: number;
  }
> = {
  power: {
    name: '威力彩',
    shortName: '威力彩',
    zone1Max: 38,
    zone1Count: 6,
    zone2Max: 8,
    hasZone2InTicket: true,
    bigThreshold: 20, // 1~19 小, 20~38 大
    essenceMinSum: 80,
    essenceMaxSum: 120,
    defaultFilters: {
      enableSumRange: true,
      minSum: 80,
      maxSum: 120,
      enableStrictDoubleConsecutive: true,
      oddEvenMode: 'no_extreme',
      bigSmallMode: 'no_extreme',
      enableSameLastDigit: false,
      preferHotNumbers: false,
    },
  },
  lotto: {
    name: '大樂透',
    shortName: '大樂透',
    zone1Max: 49,
    zone1Count: 6,
    zone2Max: 49,
    hasZone2InTicket: false,
    bigThreshold: 25, // 1~24 小, 25~49 大
    essenceMinSum: 125,
    essenceMaxSum: 175,
    defaultFilters: {
      enableSumRange: true,
      minSum: 125,
      maxSum: 175,
      enableStrictDoubleConsecutive: true,
      oddEvenMode: 'balanced',
      bigSmallMode: 'no_extreme',
      enableSameLastDigit: true,
      preferHotNumbers: false,
    },
  },
};

export function padNum(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

/**
 * Pure function: calculates longest consecutive run in a sorted ascending array.
 */
export function getMaxConsecutiveLength(nums: number[]): number {
  if (nums.length === 0) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  let maxLen = 1;
  let currentLen = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1] + 1) {
      currentLen += 1;
      if (currentLen > maxLen) maxLen = currentLen;
    } else if (sorted[i] !== sorted[i - 1]) {
      currentLen = 1;
    }
  }
  return maxLen;
}

/**
 * Pure function: checks if at least two numbers share the same last digit (n % 10).
 */
export function hasMatchingLastDigit(nums: number[]): boolean {
  const uniqueTails = new Set(nums.map((n) => n % 10));
  return uniqueTails.size < nums.length;
}

export function computeTicketStats(zone1: number[], game: GameType): TicketStats {
  const cfg = GAME_CONFIG[game];
  const sorted = [...zone1].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, n) => acc + n, 0);
  let odd = 0;
  let big = 0;
  for (const n of sorted) {
    if (n % 2 === 1) odd += 1;
    if (n >= cfg.bigThreshold) big += 1;
  }
  const even = sorted.length - odd;
  const small = sorted.length - big;
  const maxConsecutive = getMaxConsecutiveLength(sorted);
  const hasSameLastDigit = hasMatchingLastDigit(sorted);
  return {
    sum,
    odd,
    even,
    big,
    small,
    maxConsecutive,
    hasSameLastDigit,
  };
}

export interface RuleCheckDetail {
  passedAll: boolean;
  sumOk: boolean;
  consecutiveOk: boolean;
  oddEvenOk: boolean;
  bigSmallOk: boolean;
  sameLastDigitOk: boolean;
  stats: TicketStats;
}

export function evaluateFilterRules(
  zone1: number[],
  game: GameType,
  filters: FilterOptions
): RuleCheckDetail {
  const stats = computeTicketStats(zone1, game);

  const sumOk = !filters.enableSumRange || (stats.sum >= filters.minSum && stats.sum <= filters.maxSum);
  const consecutiveOk = !filters.enableStrictDoubleConsecutive || stats.maxConsecutive === 2;

  let oddEvenOk = true;
  if (filters.oddEvenMode === 'no_extreme') {
    oddEvenOk = stats.odd !== 6 && stats.odd !== 0;
  } else if (filters.oddEvenMode === 'balanced') {
    oddEvenOk = stats.odd === 3 || stats.odd === 4 || stats.odd === 2;
  }

  let bigSmallOk = true;
  if (filters.bigSmallMode === 'no_extreme') {
    bigSmallOk = stats.big !== 6 && stats.big !== 0;
  } else if (filters.bigSmallMode === 'balanced') {
    bigSmallOk = stats.big === 3 || stats.big === 4 || stats.big === 2;
  }

  const sameLastDigitOk = !filters.enableSameLastDigit || stats.hasSameLastDigit;

  return {
    passedAll: sumOk && consecutiveOk && oddEvenOk && bigSmallOk && sameLastDigitOk,
    sumOk,
    consecutiveOk,
    oddEvenOk,
    bigSmallOk,
    sameLastDigitOk,
    stats,
  };
}

/**
 * Cryptographically strong uniform random integer in [0, maxExclusive).
 * Uses rejection sampling over Uint32Array to avoid modulo bias.
 */
export function secureRandomInt(maxExclusive: number): number {
  const max = Math.floor(maxExclusive);
  if (!Number.isFinite(max) || max <= 1) return 0;
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const uint32Max = 0x100000000;
    const limit = uint32Max - (uint32Max % max);
    const buf = new Uint32Array(1);
    let value = 0;
    do {
      cryptoObj.getRandomValues(buf);
      value = buf[0];
    } while (value >= limit);
    return value % max;
  }
  return Math.floor(Math.random() * max);
}

export function secureRandomFloat(): number {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    cryptoObj.getRandomValues(buf);
    return buf[0] / 0x100000000;
  }
  return Math.random();
}

export function secureRandomId(prefix: string): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return `${prefix}_${cryptoObj.randomUUID()}`;
  }
  const suffix = secureRandomInt(0x100000000).toString(36).padStart(7, '0');
  return `${prefix}_${Date.now()}_${suffix}`;
}

function pickRandomUnique(max: number, count: number, weightedPool?: number[]): number[] {
  const chosen = new Set<number>();
  // If preferring hot numbers, gently boost sampling probability of hot numbers (not forcing all 6)
  if (weightedPool && weightedPool.length > 0) {
    const pool: number[] = [];
    for (let i = 1; i <= max; i++) {
      pool.push(i);
      if (weightedPool.includes(i)) {
        pool.push(i); // 2x weight for hot numbers
      }
    }
    while (chosen.size < count) {
      const idx = secureRandomInt(pool.length);
      chosen.add(pool[idx]);
    }
  } else {
    while (chosen.size < count) {
      chosen.add(secureRandomInt(max) + 1);
    }
  }
  return Array.from(chosen).sort((a, b) => a - b);
}

export interface GenerateResult {
  tickets: LotteryTicket[];
  relaxedWarning: boolean;
  attemptsUsed: number;
}

/**
 * Rejection Sampling generator faithful to the implementation plan.
 * Guarantees unique numbers within each ticket and unique tickets within a batch.
 */
export function generateTickets(
  game: GameType,
  count: number,
  filters: FilterOptions,
  hotZone1: number[] = [],
  hotZone2: number[] = []
): GenerateResult {
  const cfg = GAME_CONFIG[game];
  const safeCount = Math.max(1, Math.min(20, Math.floor(Number.isFinite(count) ? count : 1)));
  const tickets: LotteryTicket[] = [];
  const seenKeys = new Set<string>();
  let totalAttempts = 0;
  let relaxedWarning = false;
  const maxAttemptsPerTicket = 25000;
  const theoreticalMinSum = (cfg.zone1Count * (cfg.zone1Count + 1)) / 2;
  const theoreticalMaxSum =
    cfg.zone1Count * cfg.zone1Max - (cfg.zone1Count * (cfg.zone1Count - 1)) / 2;
  const impossibleSumRange =
    filters.enableSumRange &&
    (!Number.isFinite(filters.minSum) ||
      !Number.isFinite(filters.maxSum) ||
      filters.minSum > filters.maxSum ||
      filters.maxSum < theoreticalMinSum ||
      filters.minSum > theoreticalMaxSum);

  for (let i = 0; i < safeCount; i++) {
    let found: number[] | null = null;
    if (!impossibleSumRange) {
      for (let attempt = 0; attempt < maxAttemptsPerTicket; attempt++) {
        totalAttempts += 1;
        const candidate = pickRandomUnique(
          cfg.zone1Max,
          cfg.zone1Count,
          filters.preferHotNumbers ? hotZone1 : undefined
        );
        const key = candidate.join('-');
        if (seenKeys.has(key)) continue;

        const check = evaluateFilterRules(candidate, game, filters);
        if (check.passedAll) {
          found = candidate;
          seenKeys.add(key);
          break;
        }
      }
    }

    // Fallback if user selected mutually impossible sum bounds (e.g. minSum > maxSum or extreme narrow range)
    if (!found) {
      relaxedWarning = true;
      let fallback = pickRandomUnique(cfg.zone1Max, cfg.zone1Count);
      let fallbackAttempts = 0;
      while (seenKeys.has(fallback.join('-')) && fallbackAttempts < 500) {
        fallbackAttempts += 1;
        fallback = pickRandomUnique(cfg.zone1Max, cfg.zone1Count);
      }
      found = fallback;
      seenKeys.add(found.join('-'));
    }

    let zone2: number | null = null;
    if (cfg.hasZone2InTicket) {
      if (filters.preferHotNumbers && hotZone2.length > 0 && secureRandomFloat() < 0.6) {
        zone2 = hotZone2[secureRandomInt(hotZone2.length)];
      } else {
        zone2 = secureRandomInt(cfg.zone2Max) + 1;
      }
    }

    tickets.push({
      id: secureRandomId('tk'),
      game,
      zone1: found,
      zone2,
      createdAt: Date.now() + i,
      source: 'machine',
      stats: computeTicketStats(found, game),
    });
  }

  return { tickets, relaxedWarning, attemptsUsed: totalAttempts };
}

/**
 * Official Taiwan Power Lottery (威力彩) & Lotto 6/49 (大樂透) Prize Evaluation
 */
export function evaluatePrize(
  ticket: LotteryTicket,
  draw: HistoricalDraw
): SingleDrawMatchResult {
  const drawSet = new Set(draw.zone1);
  const matchedZone1 = ticket.zone1.filter((n) => drawSet.has(n));
  const m1 = matchedZone1.length;

  if (ticket.game === 'power') {
    const m2 = ticket.zone2 !== null && ticket.zone2 === draw.zone2;
    let prize: PrizeTierInfo | null = null;

    if (m1 === 6 && m2) {
      prize = { tier: '頭獎', rank: 1, estimatedPrize: 200000000, description: '第一區全中 + 第二區中' };
    } else if (m1 === 6) {
      prize = { tier: '貳獎', rank: 2, estimatedPrize: 5000000, description: '第一區全中' };
    } else if (m1 === 5 && m2) {
      prize = { tier: '參獎', rank: 3, estimatedPrize: 150000, description: '第一區中5碼 + 第二區中' };
    } else if (m1 === 5) {
      prize = { tier: '肆獎', rank: 4, estimatedPrize: 20000, description: '第一區中5碼' };
    } else if (m1 === 4 && m2) {
      prize = { tier: '伍獎', rank: 5, estimatedPrize: 4000, description: '第一區中4碼 + 第二區中' };
    } else if (m1 === 4) {
      prize = { tier: '陸獎', rank: 6, estimatedPrize: 800, description: '第一區中4碼' };
    } else if (m1 === 3 && m2) {
      prize = { tier: '柒獎', rank: 7, estimatedPrize: 400, description: '第一區中3碼 + 第二區中' };
    } else if (m1 === 2 && m2) {
      prize = { tier: '捌獎', rank: 8, estimatedPrize: 200, description: '第一區中2碼 + 第二區中' };
    } else if (m1 === 3) {
      prize = { tier: '玖獎', rank: 9, estimatedPrize: 100, description: '第一區中3碼' };
    } else if (m1 === 1 && m2) {
      prize = { tier: '普獎', rank: 10, estimatedPrize: 100, description: '第一區中1碼 + 第二區中' };
    }

    return { draw, matchedZone1, matchedZone2: m2, prize };
  }

  // 大樂透 (Lotto 6/49): draw.zone2 is the 特別號
  const matchedSpecial = ticket.zone1.includes(draw.zone2);
  let prize: PrizeTierInfo | null = null;
  if (m1 === 6) {
    prize = { tier: '頭獎', rank: 1, estimatedPrize: 100000000, description: '中6碼' };
  } else if (m1 === 5 && matchedSpecial) {
    prize = { tier: '貳獎', rank: 2, estimatedPrize: 2000000, description: '中5碼 + 特別號' };
  } else if (m1 === 5) {
    prize = { tier: '參獎', rank: 3, estimatedPrize: 50000, description: '中5碼' };
  } else if (m1 === 4 && matchedSpecial) {
    prize = { tier: '肆獎', rank: 4, estimatedPrize: 15000, description: '中4碼 + 特別號' };
  } else if (m1 === 4) {
    prize = { tier: '伍獎', rank: 5, estimatedPrize: 2000, description: '中4碼' };
  } else if (m1 === 3 && matchedSpecial) {
    prize = { tier: '陸獎', rank: 6, estimatedPrize: 1000, description: '中3碼 + 特別號' };
  } else if (m1 === 2 && matchedSpecial) {
    prize = { tier: '柒獎', rank: 7, estimatedPrize: 400, description: '中2碼 + 特別號' };
  } else if (m1 === 3) {
    prize = { tier: '普獎', rank: 8, estimatedPrize: 400, description: '中3碼' };
  }

  return { draw, matchedZone1, matchedZone2: matchedSpecial, prize };
}

export function checkTicketAgainstDraws(
  ticket: LotteryTicket,
  draws: HistoricalDraw[]
): TicketCheckSummary {
  const matches: SingleDrawMatchResult[] = [];
  const tierCounts: Record<string, { count: number; rank: number; estimatedTotal: number }> = {};
  let totalEstimatedPrize = 0;
  let bestPrize: PrizeTierInfo | null = null;

  for (const draw of draws) {
    if (draw.game !== ticket.game) continue;
    const res = evaluatePrize(ticket, draw);
    if (res.prize) {
      matches.push(res);
      totalEstimatedPrize += res.prize.estimatedPrize;
      if (!tierCounts[res.prize.tier]) {
        tierCounts[res.prize.tier] = {
          count: 0,
          rank: res.prize.rank,
          estimatedTotal: 0,
        };
      }
      tierCounts[res.prize.tier].count += 1;
      tierCounts[res.prize.tier].estimatedTotal += res.prize.estimatedPrize;
      if (!bestPrize || res.prize.rank < bestPrize.rank) {
        bestPrize = res.prize;
      }
    }
  }

  return {
    ticket,
    periodsChecked: draws.length,
    matches,
    tierCounts,
    totalWinningDraws: matches.length,
    totalEstimatedPrize,
    bestPrize,
  };
}

export function analyzeHistory(draws: HistoricalDraw[], game: GameType): HistoryAnalysis {
  const cfg = GAME_CONFIG[game];
  const n = draws.length;
  const z1Counts = new Array<number>(cfg.zone1Max + 1).fill(0);
  const z2Counts = new Array<number>(cfg.zone2Max + 1).fill(0);

  let totalSum = 0;
  let essenceCount = 0;
  let strictDoubleCount = 0;
  let sameTailCount = 0;

  const oddEvenMap: Record<string, number> = {
    '6:0': 0,
    '5:1': 0,
    '4:2': 0,
    '3:3': 0,
    '2:4': 0,
    '1:5': 0,
    '0:6': 0,
  };
  const bigSmallMap: Record<string, number> = {
    '6:0': 0,
    '5:1': 0,
    '4:2': 0,
    '3:3': 0,
    '2:4': 0,
    '1:5': 0,
    '0:6': 0,
  };

  const buckets =
    game === 'power'
      ? [
          { label: '<80', min: 0, max: 79, count: 0, isEssence: false },
          { label: '80-99', min: 80, max: 99, count: 0, isEssence: true },
          { label: '100-120', min: 100, max: 120, count: 0, isEssence: true },
          { label: '121-145', min: 121, max: 145, count: 0, isEssence: false },
          { label: '>145', min: 146, max: 999, count: 0, isEssence: false },
        ]
      : [
          { label: '<125', min: 0, max: 124, count: 0, isEssence: false },
          { label: '125-149', min: 125, max: 149, count: 0, isEssence: true },
          { label: '150-175', min: 150, max: 175, count: 0, isEssence: true },
          { label: '176-205', min: 176, max: 205, count: 0, isEssence: false },
          { label: '>205', min: 206, max: 999, count: 0, isEssence: false },
        ];

  for (const d of draws) {
    for (const num of d.zone1) {
      if (num >= 1 && num <= cfg.zone1Max) z1Counts[num] += 1;
    }
    if (d.zone2 >= 1 && d.zone2 <= cfg.zone2Max) z2Counts[d.zone2] += 1;

    const stats = computeTicketStats(d.zone1, game);
    totalSum += stats.sum;
    if (stats.maxConsecutive === 2) strictDoubleCount += 1;
    if (stats.hasSameLastDigit) sameTailCount += 1;

    const essenceCheck = evaluateFilterRules(d.zone1, game, cfg.defaultFilters);
    if (essenceCheck.passedAll) essenceCount += 1;

    const oeKey = `${stats.odd}:${stats.even}`;
    if (oeKey in oddEvenMap) oddEvenMap[oeKey] += 1;

    const bsKey = `${stats.big}:${stats.small}`;
    if (bsKey in bigSmallMap) bigSmallMap[bsKey] += 1;

    for (const b of buckets) {
      if (stats.sum >= b.min && stats.sum <= b.max) {
        b.count += 1;
        break;
      }
    }
  }

  const zone1Freq: NumberFrequency[] = [];
  for (let i = 1; i <= cfg.zone1Max; i++) {
    zone1Freq.push({ num: i, count: z1Counts[i], rate: n > 0 ? z1Counts[i] / n : 0 });
  }
  const zone2Freq: NumberFrequency[] = [];
  for (let i = 1; i <= cfg.zone2Max; i++) {
    zone2Freq.push({ num: i, count: z2Counts[i], rate: n > 0 ? z2Counts[i] / n : 0 });
  }

  const hotZone1 = [...zone1Freq].sort((a, b) => b.count - a.count || a.num - b.num).slice(0, 8);
  const coldZone1 = [...zone1Freq].sort((a, b) => a.count - b.count || a.num - b.num).slice(0, 8);
  const hotZone2 = [...zone2Freq].sort((a, b) => b.count - a.count || a.num - b.num).slice(0, 4);

  const oddEvenDist = Object.entries(oddEvenMap)
    .filter(([, c]) => c > 0)
    .map(([label, count]) => ({ label, count, pct: n > 0 ? Math.round((count / n) * 100) : 0 }))
    .sort((a, b) => b.count - a.count);

  const bigSmallDist = Object.entries(bigSmallMap)
    .filter(([, c]) => c > 0)
    .map(([label, count]) => ({ label, count, pct: n > 0 ? Math.round((count / n) * 100) : 0 }))
    .sort((a, b) => b.count - a.count);

  return {
    periodCount: n,
    zone1Freq,
    zone2Freq,
    hotZone1,
    coldZone1,
    hotZone2,
    averageSum: n > 0 ? Math.round(totalSum / n) : 0,
    essencePoolMatchRate: n > 0 ? Math.round((essenceCount / n) * 100) : 0,
    strictDoubleConsecutiveRate: n > 0 ? Math.round((strictDoubleCount / n) * 100) : 0,
    sameLastDigitRate: n > 0 ? Math.round((sameTailCount / n) * 100) : 0,
    oddEvenDist,
    bigSmallDist,
    sumBuckets: buckets.map(({ label, count, isEssence }) => ({ label, count, isEssence })),
  };
}
