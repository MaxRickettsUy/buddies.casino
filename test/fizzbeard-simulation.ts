/** Run with node test/fizzbeard-simulation.ts [rounds]. Shares the rounds between half the
 * computer's cores, each with its own seed, so a run can be repeated on the same number of cores.
 * Live draws use crypto.randomInt in server/fizzbeard/room.ts. */
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { MAX_WIN } from '../shared/fizzbeard.ts';
import { JACKPOT_CONTRIB_CENTS, JACKPOT_ODDS, JACKPOT_SEED } from '../shared/slots.ts';
import { spin } from '../server/fizzbeard/spin.ts';

type Tally = Record<'rounds' | 'base' | 'pops' | 'fit' | 'happy' | 'squares' | 'hits' | 'ahead' | 'hiccups' | 'minis' | 'fits' | 'bonuses' | 'freeSpins' | 'capped' | 'best', number>;

/** xoshiro128**: a far longer and more even sequence than a plain 32-bit generator's. */
function seeded(seed: number) {
  const s = [0x9e3779b9 ^ seed, 0x243f6a88 + seed, 0xb7e15162, 0x71374491];
  const rotl = (x: number, k: number) => (x << k) | (x >>> (32 - k));
  const next = () => {
    const result = Math.imul(rotl(Math.imul(s[1], 5), 7), 9) >>> 0;
    const t = s[1] << 9;
    s[2] ^= s[0]; s[3] ^= s[1]; s[1] ^= s[2]; s[0] ^= s[3]; s[2] ^= t; s[3] = rotl(s[3], 11);
    return result / 2 ** 32;
  };
  for (let i = 0; i < 100; i++) next();
  return (n: number) => Math.floor(next() * n);
}

const NONE = { mini: 0, minor: 0, fizz: 0 };

function play(rounds: number, seed: number): Tally {
  const roll = seeded(seed);
  const bet = 5;
  const t: Tally = { rounds, base: 0, pops: 0, fit: 0, happy: 0, squares: 0, hits: 0, ahead: 0, hiccups: 0, minis: 0, fits: 0, bonuses: 0, freeSpins: 0, capped: 0, best: 0 };
  for (let i = 0; i < rounds; i++) {
    let r = spin(bet, null, NONE, roll);
    const pops = r.bubbles.reduce((a, b) => a + b, 0);
    t.pops += pops / bet;
    t.base += (r.paid - pops) / bet;
    if (r.paid) t.hits++;
    if (r.hexed.length) t.hiccups++;
    if (pops) t.minis++;
    const fit = !!r.bonus?.fit;
    if (fit) t.fits++;
    else if (r.bonus) t.bonuses++;
    while (r.bonus) {
      r = spin(bet, r.bonus, NONE, roll);
      t[fit ? 'fit' : 'happy'] += r.paid / bet;
      if (!fit) t.freeSpins++;
    }
    const total = r.total / bet;
    if (total > 1) t.ahead++;
    if (total >= MAX_WIN) t.capped++;
    t.best = Math.max(t.best, total);
    t.squares += total ** 2;
  }
  return t;
}

if (!isMainThread) parentPort!.postMessage(play(workerData.rounds, workerData.seed));
else {
  const rounds = Number(process.argv[2] ?? 10_000_000);
  if (!Number.isSafeInteger(rounds) || rounds < 1) throw new Error('Enter a positive number of rounds.');
  const threads = Math.max(1, Math.floor(availableParallelism() / 2));
  const parts = await Promise.all(Array.from({ length: threads }, (_, seed) => new Promise<Tally>((done, fail) =>
    new Worker(new URL(import.meta.url), { workerData: { rounds: Math.ceil(rounds / threads), seed } }).once('message', done).once('error', fail))));
  const t = parts.reduce((a, b) => Object.fromEntries(Object.keys(a).map((k) => [k, k === 'best' ? Math.max(a.best, b.best) : a[k as keyof Tally] + b[k as keyof Tally]])) as Tally);
  const mean = (t.base + t.pops + t.fit + t.happy) / t.rounds;
  // Too rare to sample, but exact: each dollar bet puts its cut in the pot and buys its share of the $500 it starts from.
  const jackpot = JACKPOT_CONTRIB_CENTS / 100 + JACKPOT_SEED / JACKPOT_ODDS;
  console.log({
    rounds: t.rounds, returnPerDollar: mean + jackpot, fromJackpot: jackpot, withoutJackpot: mean, standardError: Math.sqrt((t.squares / t.rounds - mean ** 2) / t.rounds),
    fromPaidSpins: t.base / t.rounds, fromMini: t.pops / t.rounds, fromMinor: t.fit / t.rounds, fromHappyHour: t.happy / t.rounds, anyWin: t.hits / t.rounds, cameOutAhead: t.ahead / t.rounds,
    oneHiccupIn: t.rounds / t.hiccups, oneMiniIn: t.rounds / t.minis, averageMini: t.pops / t.minis, oneFitIn: t.rounds / t.fits, averageFit: t.fit / t.fits, oneHappyHourIn: t.rounds / t.bonuses, averageHappyHour: t.happy / t.bonuses,
    averageFreeSpins: t.freeSpins / t.bonuses, oneCappedIn: t.rounds / t.capped, best: t.best,
  });
}
