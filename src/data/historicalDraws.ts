import { GameType, HistoricalDraw } from '../types/lottery';
import { GAME_CONFIG, secureRandomInt } from '../engine/lotteryEngine';

export const MAX_IMPORT_CHARS = 50_000;
export const MAX_IMPORT_LINES = 200;
export const MAX_PERIOD_LENGTH = 24;
export const MAX_CUSTOM_DRAWS_PER_GAME = 200;

/**
 * Deterministic PRNG (Mulberry32) so bundled historical archives remain consistent across reloads
 * when loading N periods (10, 20, 30, 50, 100, up to 200).
 */
function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Generates realistic Taiwan lottery schedule dates going backwards from Dec 2026.
 * Power Lottery draws on Monday (1) & Thursday (4).
 * Lotto 6/49 draws on Tuesday (2) & Friday (5).
 */
function getDrawDates(game: GameType, count: number): string[] {
  const targetDays = game === 'power' ? [1, 4] : [2, 5];
  const cursor = new Date(2026, 11, 21); // 2026-12-21 (Mon)
  const dates: string[] = [];
  while (dates.length < count) {
    if (targetDays.includes(cursor.getDay())) {
      dates.push(formatDate(cursor));
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return dates;
}

/**
 * Curated realistic recent draws (seeded with real-style statistical distribution)
 * plus seamless expansion up to N periods.
 */
export function buildHistoricalArchive(game: GameType, periodCount: number): HistoricalDraw[] {
  const safeCount = Math.max(1, Math.min(200, Math.floor(periodCount)));
  const cfg = GAME_CONFIG[game];
  const rng = createSeededRng(game === 'power' ? 20261222 : 64920261);
  const dates = getDrawDates(game, safeCount);
  const draws: HistoricalDraw[] = [];

  // Latest ROC year 115 period base
  const latestPeriodNum = game === 'power' ? 115000102 : 115000104;

  for (let i = 0; i < safeCount; i++) {
    const picked = new Set<number>();
    while (picked.size < 6) {
      picked.add(Math.floor(rng() * cfg.zone1Max) + 1);
    }
    const zone1 = Array.from(picked).sort((a, b) => a - b);

    let zone2: number;
    if (game === 'power') {
      zone2 = Math.floor(rng() * cfg.zone2Max) + 1;
    } else {
      // Lotto 6/49 special number cannot duplicate zone1
      let sp = Math.floor(rng() * cfg.zone2Max) + 1;
      while (picked.has(sp)) {
        sp = Math.floor(rng() * cfg.zone2Max) + 1;
      }
      zone2 = sp;
    }

    const periodOffset = i;
    const yearBase = latestPeriodNum - periodOffset;
    // Handle ROC year roll-over nicely if N > 102
    const period =
      yearBase >= 115000001
        ? String(yearBase)
        : String(114000104 - (115000000 - yearBase));

    draws.push({
      period,
      date: dates[i],
      game,
      zone1,
      zone2,
    });
  }

  return draws;
}

/**
 * Generates a fresh random simulated draw (for "模擬開獎對獎" gameplay)
 */
export function generateVirtualDraw(game: GameType, nextPeriodLabel: string): HistoricalDraw {
  const cfg = GAME_CONFIG[game];
  const picked = new Set<number>();
  while (picked.size < 6) {
    picked.add(secureRandomInt(cfg.zone1Max) + 1);
  }
  const zone1 = Array.from(picked).sort((a, b) => a - b);
  let zone2: number;
  if (game === 'power') {
    zone2 = secureRandomInt(cfg.zone2Max) + 1;
  } else {
    zone2 = secureRandomInt(cfg.zone2Max) + 1;
    while (picked.has(zone2)) {
      zone2 = secureRandomInt(cfg.zone2Max) + 1;
    }
  }
  return {
    period: nextPeriodLabel,
    date: formatDate(new Date()),
    game,
    zone1,
    zone2,
  };
}

/**
 * Parses user-pasted historical draw lines.
 * Accepts lines like:
 *   04 11 12 19 27 35 + 06
 *   115000103, 02, 09, 15, 16, 28, 33, 03
 */
export function parseImportedDraws(
  rawText: string,
  game: GameType
): { draws: HistoricalDraw[]; errors: number; truncated: boolean } {
  const cfg = GAME_CONFIG[game];
  const boundedText = typeof rawText === 'string' ? rawText.slice(0, MAX_IMPORT_CHARS) : '';
  const allLines = boundedText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const truncated = rawText.length > MAX_IMPORT_CHARS || allLines.length > MAX_IMPORT_LINES;
  const lines = allLines.slice(0, MAX_IMPORT_LINES);

  const draws: HistoricalDraw[] = [];
  let errors = 0;

  lines.forEach((line, idx) => {
    const tokens = line.match(/\d{1,24}/g);
    if (!tokens || tokens.length < 7) {
      errors += 1;
      return;
    }

    let period = `自訂-${String(idx + 1).padStart(2, '0')}`;
    let nums: number[];

    // If first token is 6+ digits (e.g. 115000103), treat it as period ID (bounded length)
    if (tokens.length >= 8 && tokens[0].length >= 6) {
      period = tokens[0].slice(0, MAX_PERIOD_LENGTH);
      nums = tokens.slice(1, 8).map(Number);
    } else {
      nums = tokens.slice(0, 7).map(Number);
    }

    const z1 = nums.slice(0, 6);
    const z2 = nums[6];

    const z1Set = new Set(z1);
    const validZ1 =
      z1Set.size === 6 &&
      z1.every((n) => Number.isInteger(n) && n >= 1 && n <= cfg.zone1Max);
    const validZ2 =
      Number.isInteger(z2) &&
      (game === 'power'
        ? z2 >= 1 && z2 <= cfg.zone2Max
        : z2 >= 1 && z2 <= cfg.zone2Max && !z1Set.has(z2));

    if (!validZ1 || !validZ2) {
      errors += 1;
      return;
    }

    draws.push({
      period,
      date: formatDate(new Date()),
      game,
      zone1: [...z1].sort((a, b) => a - b),
      zone2: z2,
    });
  });

  return { draws, errors, truncated };
}
