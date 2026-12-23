/** Run with node test/brock-simulation.ts [rounds]. Shares the rounds between half the computer's
 * cores, each with its own seed, so a run can be repeated on the same number of cores.
 * Live draws use crypto.randomInt in server/brock/room.ts. */
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { MAX_WIN, tunnelAfter } from '../shared/brock.ts';
import { JACKPOT_CONTRIB_CENTS, JACKPOT_ODDS, JACKPOT_SEED } from '../shared/slots.ts';
import { dig, spin } from '../server/brock/spin.ts';

type Tally = Record<'rounds' | 'base' | 'rush' | 'squares' | 'hits' | 'ahead' | 'smashes' | 'rushes' | 'through' | 'lucky' | 'digs' | 'motherlodes' | 'capped' | 'best', number>;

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

/** One long sitting at one bet, so the tunnel is dug as a player would dig it. */
function play(rounds: number, seed: number): Tally {
  const roll = seeded(seed);
  const bet = 5;
  let dug = 0;
  const t: Tally = { rounds, base: 0, rush: 0, squares: 0, hits: 0, ahead: 0, smashes: 0, rushes: 0, through: 0, lucky: 0, digs: 0, motherlodes: 0, capped: 0, best: 0 };
  for (let i = 0; i < rounds; i++) {
    let r = spin(bet, dug, roll);
    dug = tunnelAfter(r);
    t.base += r.paid / bet;
    if (r.paid) t.hits++;
    if (r.smashed.length) t.smashes++;
    if (r.bonus) t.rushes++;
    if (r.through) t.through++;
    if (r.lucky) t.lucky++;
    while (r.bonus) {
      r = dig(r.bonus, dug, roll);
      t.rush += r.paid / bet;
      t.digs++;
      if (r.motherlode) t.motherlodes++;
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
  const mean = (t.base + t.rush) / t.rounds;
  // Too rare to sample, but exact: each dollar bet puts its cut in the pot and buys its share of the $500 it starts from.
  const jackpot = JACKPOT_CONTRIB_CENTS / 100 + JACKPOT_SEED / JACKPOT_ODDS;
  console.log({
    rounds: t.rounds, returnPerDollar: mean + jackpot, fromJackpot: jackpot, withoutJackpot: mean, standardError: Math.sqrt((t.squares / t.rounds - mean ** 2) / t.rounds),
    fromPaidSpins: t.base / t.rounds, fromRush: t.rush / t.rounds, anyWin: t.hits / t.rounds, cameOutAhead: t.ahead / t.rounds,
    oneSmashIn: t.rounds / t.smashes, oneRushIn: t.rounds / t.rushes, oneThroughIn: t.rounds / t.through, oneLuckyIn: t.rounds / t.lucky,
    averageRush: t.rush / t.rushes, averageDigs: t.digs / t.rushes, oneMotherlodeInRushes: t.rushes / t.motherlodes, oneCappedIn: t.rounds / t.capped, best: t.best,
  });
}
