import { BETS as CRAPS_BETS, type Bets, type Dice, HARDWAYS, type Outcome, PROP_IDS, betTotal, edgeOf as crapsEdge, judge as crapsJudge, paysLabel as crapsPays } from './craps.ts';
import type { TableCommon } from './types.ts';

/**
 * Bubble Craps (docs/games/bubble.md): crapless craps on a machine of your own. Every number but 7
 * is a point, so the come-out can only win or set one. Here: every bet, what it pays and in what
 * steps, what it can do once it's down, and how one roll settles them all. Hardways and one-roll
 * bets are the craps table's own (shared/craps.ts).
 */

/** Everything but 7: any of them can be the point, or hold a Come, Place or Buy bet. */
export const NUMBERS = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12] as const;
export type Num = (typeof NUMBERS)[number];
export const isNum = (n: unknown): n is Num => NUMBERS.includes(n as Num);

type Pays = readonly [number, number];
/** True odds of each number before a 7: what odds and Buy bets pay. */
const TRUE: Record<Num, Pays> = { 2: [6, 1], 3: [3, 1], 4: [2, 1], 5: [3, 2], 6: [6, 5], 8: [6, 5], 9: [3, 2], 10: [2, 1], 11: [3, 1], 12: [6, 1] };
const PLACE: Record<Num, Pays> = { 2: [11, 2], 3: [11, 4], 4: [9, 5], 5: [7, 5], 6: [7, 6], 8: [7, 6], 9: [7, 5], 10: [9, 5], 11: [11, 4], 12: [11, 2] };
/** The most odds, in times the bet they're behind: 3-4-5x, and less on the numbers that pay more. */
const ODDS_TIMES: Record<Num, number> = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };
/** A Buy bet goes in these, and the house keeps $1 of each one's winnings. */
export const BUY_STEP = 20;

/** Lucky Roller: every number in the set before a 7. */
export const LUCKY = {
  low: { label: 'Low rolls', needs: [2, 3, 4, 5, 6], pays: 30 },
  all: { label: "Roll 'em all", needs: [2, 3, 4, 5, 6, 8, 9, 10, 11, 12], pays: 155 },
  high: { label: 'High rolls', needs: [8, 9, 10, 11, 12], pays: 30 },
} as const satisfies Record<string, { label: string; needs: readonly number[]; pays: number }>;
export type Lucky = keyof typeof LUCKY;
export const LUCKY_IDS = Object.keys(LUCKY) as Lucky[];

export type Kind = 'pass' | 'come' | 'come-on' | 'odds' | 'place' | 'buy' | 'field' | 'lucky' | 'hard' | 'prop';

export interface Spot {
  id: string;
  kind: Kind;
  label: string;
  number: Num | null;
  /** The bet that odds sit behind. */
  behind: string | null;
  /** Bets go in multiples of this, so every win pays whole dollars. */
  step: number;
  min: number;
  max: number;
  /** A winning bet stays down, and only its winnings come back. */
  staysUp: boolean;
}

const MAIN = { min: 5, max: 1_000 };
const SIDE = { min: 1, max: 100 };

/** Every spot, by id: `pass`, `come`, `come6`, `odds-pass`, `odds-come6`, `place6`, `buy6`, `field`, `low`, `all`, `high`, `hard6`, `any7` and the rest. */
export const BETS: ReadonlyMap<string, Spot> = (() => {
  const m = new Map<string, Spot>();
  const add = (s: Pick<Spot, 'id' | 'kind' | 'label'> & Partial<Spot>, limits = MAIN) => {
    const step = s.step ?? 1;
    m.set(s.id, { number: null, behind: null, staysUp: false, step, min: Math.ceil(limits.min / step) * step, max: Math.floor(limits.max / step) * step, ...s });
  };
  add({ id: 'pass', kind: 'pass', label: 'Pass Line', staysUp: true });
  // In the point's steps and up to its limit, checked when it's placed.
  add({ id: 'odds-pass', kind: 'odds', behind: 'pass', label: 'Pass Line odds', min: 1 });
  add({ id: 'come', kind: 'come', label: 'Come' });
  add({ id: 'field', kind: 'field', label: 'Field', staysUp: true });
  for (const n of NUMBERS) {
    add({ id: `come${n}`, kind: 'come-on', number: n, label: `Come on ${n}` });
    add({ id: `odds-come${n}`, kind: 'odds', number: n, behind: `come${n}`, label: `Come odds on ${n}`, step: TRUE[n][1], min: TRUE[n][1] });
    add({ id: `place${n}`, kind: 'place', number: n, label: `Place ${n}`, step: PLACE[n][1], staysUp: true });
    add({ id: `buy${n}`, kind: 'buy', number: n, label: `Buy ${n}`, step: BUY_STEP, staysUp: true });
  }
  for (const id of LUCKY_IDS) add({ id, kind: 'lucky', label: LUCKY[id].label }, SIDE);
  for (const id of [...HARDWAYS.map((n) => `hard${n}`), ...PROP_IDS]) {
    const { kind, label, step, min, max } = CRAPS_BETS.get(id)!;
    add({ id, kind: kind as 'hard' | 'prop', label, step, min, max, staysUp: true });
  }
  return m;
})();
export const isBetId = (id: unknown): id is string => typeof id === 'string' && BETS.has(id);

/** Where a machine stands between rolls. It's the wallet's, so it follows you to another one. */
export interface Felt {
  point: Num | null;
  /** Dollars by bet id: already out of the bankroll. */
  bets: Bets;
  /** Numbers rolled since the last 7, for Lucky Roller. */
  hits: Num[];
}
export const emptyFelt = (): Felt => ({ point: null, bets: {}, hits: [] });

const money = (n: number) => `$${n.toLocaleString('en-US')}`;
const frac = ([w, s]: Pays) => `${w} to ${s}`;

/** What a bet pays, as it reads on the felt. Pass Line odds depend on the point. */
export function paysLabel(id: string, point: Num | null = null): string {
  const b = BETS.get(id)!;
  const n = b.number ?? point;
  switch (b.kind) {
    case 'odds': return n ? frac(TRUE[n]) : 'true odds';
    case 'place': return frac(PLACE[b.number!]);
    case 'buy': return `${frac(TRUE[b.number!])}, less $1 for every $${BUY_STEP} bet`;
    case 'field': return '1 to 1, or 2 to 1 on 2 and 12';
    case 'lucky': return `${LUCKY[id as Lucky].pays} to 1`;
    case 'hard':
    case 'prop': return crapsPays(id);
    default: return '1 to 1';
  }
}

/** The house edge of each bet, as a share of what's bet, worked out exactly in test/bubble.test.ts. */
const PLACE_EDGE: Record<Num, number> = { 2: 1 / 14, 3: 1 / 16, 4: 1 / 15, 5: 1 / 25, 6: 1 / 66, 8: 1 / 66, 9: 1 / 25, 10: 1 / 15, 11: 1 / 16, 12: 1 / 14 };
const BUY_EDGE: Record<Num, number> = { 2: 1 / 140, 3: 1 / 80, 4: 1 / 60, 5: 1 / 50, 6: 1 / 44, 8: 1 / 44, 9: 1 / 50, 10: 1 / 60, 11: 1 / 80, 12: 1 / 140 };
const LINE_EDGE = 373 / 6930;
export function edgeOf(id: string): number {
  const b = BETS.get(id)!;
  switch (b.kind) {
    case 'odds': return 0;
    case 'place': return PLACE_EDGE[b.number!];
    case 'buy': return BUY_EDGE[b.number!];
    case 'field': return 1 / 18;
    case 'lucky': return 1 - (LUCKY[id as Lucky].pays + 1) * luckyChance(LUCKY[id as Lucky].needs);
    case 'hard':
    case 'prop': return crapsEdge(id);
    default: return LINE_EDGE;
  }
}
export const edgeLabel = (id: string) => `${(edgeOf(id) * 100).toFixed(2).replace(/\.?0+$/, '')}%`;

/** Ways two dice make a total, of 36. */
export const ways = (total: number) => 6 - Math.abs(7 - total);

/** The chance of rolling every number in `needs` before a 7, exactly, by inclusion and exclusion. */
export function luckyChance(needs: readonly number[]): number {
  let p = 0;
  for (let set = 0; set < 1 << needs.length; set++) {
    let w = 0;
    let sign = 1;
    needs.forEach((n, i) => { if (set & (1 << i)) { w += ways(n); sign = -sign; } });
    // The chance a 7 comes before every number in the set, added or taken away by the set's size.
    p += (sign * 6) / (6 + w);
  }
  return p;
}

// ─── Betting ────────────────────────────────────────────────────────────────

const numberOf = (b: Spot, point: Num | null) => b.number ?? point;
const stepOf = (b: Spot, point: Num | null) => (b.kind === 'odds' && numberOf(b, point) ? TRUE[numberOf(b, point)!][1] : b.step);

/** The most odds `id` can hold behind the bet in `bets`, in steps that pay whole dollars. */
export function maxOdds(bets: Bets, id: string, point: Num | null): number {
  const b = BETS.get(id);
  const n = b && numberOf(b, point);
  if (!b || b.kind !== 'odds' || !n) return 0;
  const step = TRUE[n][1];
  return Math.floor(((bets[b.behind!] ?? 0) * ODDS_TIMES[n]) / step) * step;
}

/** Why `id` can't change from `was` to `now`, or null if it can. */
function changeProblem(id: string, { point, hits }: Felt): string | null {
  switch (BETS.get(id)!.kind) {
    case 'pass': return point ? 'The Pass Line stays as it is until the point is decided.' : null;
    case 'come': return point ? null : "Come bets go down once there's a point. For now, bet the Pass Line.";
    case 'come-on': return 'A Come bet on its number stays until it wins or loses.';
    case 'lucky': return hits.length ? 'Lucky Roller bets open again after the next 7.' : null;
    case 'odds': return BETS.get(id)!.behind === 'pass' && !point ? "Odds go behind the Pass Line once there's a point." : null;
    default: return null;
  }
}
export const canChange = (id: string, felt: Felt) => changeProblem(id, felt) === null;

/** Why this felt's bets can't become `next`, or null if they can. `funds` covers what's added. */
export function betsProblem(felt: Felt, next: unknown, funds: number): string | null {
  if (!next || typeof next !== 'object' || Array.isArray(next)) return "Those bets don't make sense.";
  for (const [id, amount] of Object.entries(next)) {
    if (!isBetId(id)) return "That isn't a bet on this machine.";
    if (typeof amount !== 'number' || !Number.isInteger(amount) || amount < 0) return 'Bets are whole dollars.';
  }
  const bets = next as Bets;
  for (const id of new Set([...Object.keys(felt.bets), ...Object.keys(bets)])) {
    if ((felt.bets[id] ?? 0) === (bets[id] ?? 0)) continue;
    const problem = changeProblem(id, felt);
    if (problem) return problem;
  }
  for (const [id, amount] of Object.entries(bets)) {
    if (!amount) continue;
    const b = BETS.get(id)!;
    if (b.kind === 'odds') {
      // Checked even when they haven't changed, so taking a bet down can't leave its odds behind.
      const most = maxOdds(bets, id, felt.point);
      const step = stepOf(b, felt.point);
      if (!most) return `${b.label} need a ${BETS.get(b.behind!)!.label} bet in front of them.`;
      if (amount > most) return `${b.label} go up to ${money(most)}.`;
      if (amount % step) return `${b.label} go in ${money(step)}s.`;
    } else if (amount !== (felt.bets[id] ?? 0)) {
      if (amount < b.min) return `${b.label} is at least ${money(b.min)}.`;
      if (amount > b.max) return `${b.label} is at most ${money(b.max)}.`;
      if (amount % b.step) return `${b.label} goes in ${money(b.step)}s.`;
    }
  }
  if (betTotal(bets) - betTotal(felt.bets) > funds) return "You don't have that much in your bankroll.";
  return null;
}

/** What a chip of `chip` dollars on `id` makes it: the next amount its steps and limits allow, or null if it can't grow. */
export function addChip(bets: Bets, id: string, chip: number, point: Num | null): number | null {
  const b = BETS.get(id)!;
  const now = bets[id] ?? 0;
  const step = stepOf(b, point);
  const most = b.kind === 'odds' ? maxOdds(bets, id, point) : b.max;
  const next = Math.min(most, Math.max(b.kind === 'odds' ? step : b.min, now + step, Math.round((now + chip) / step) * step));
  return next > now ? next : null;
}

/** The bets that come back when you leave: everything not tied to a roll already made. */
export const removable = (felt: Felt): Bets => Object.fromEntries(Object.entries(felt.bets).filter(([id]) => canChange(id, felt)));

/** `bets` with every one that can go up doubled, as far as its limit. */
export function doubled(felt: Felt, bets: Bets): Bets {
  const out = { ...bets };
  for (const [id, amount] of Object.entries(bets)) {
    if (!canChange(id, felt)) continue;
    const next = addChip(out, id, amount, felt.point);
    if (next) out[id] = next;
  }
  return out;
}

/** `bets` with what `was` had put back, where the felt still takes it. */
export function repeated(felt: Felt, bets: Bets, was: Bets): Bets {
  const out = { ...bets };
  for (const [id, amount] of Object.entries(was)) {
    if (amount <= (out[id] ?? 0) || !canChange(id, felt)) continue;
    const most = BETS.get(id)!.kind === 'odds' ? maxOdds(out, id, felt.point) : amount;
    const step = stepOf(BETS.get(id)!, felt.point);
    const next = Math.floor(Math.min(amount, most) / step) * step;
    if (next > (out[id] ?? 0)) out[id] = next;
  }
  return out;
}

// ─── A roll ─────────────────────────────────────────────────────────────────

/** One settled roll: what was there before it, and what it did. */
export interface BubbleRoll {
  dice: Dice;
  before: Felt;
  outcomes: Outcome[];
  /** What went back to the bankroll: winnings, and stakes that come off with them. */
  back: number;
  /** Winnings less stakes lost. */
  net: number;
  /** What a daily objective it finished paid, already in the bankroll: kept off the screen until the dice land. */
  reward?: number;
}

/** Settles the whole felt against one roll. */
export function settle(before: Felt, dice: Dice): { roll: BubbleRoll; after: Felt } {
  const { point, bets } = before;
  const t = dice[0] + dice[1];
  const comeOut = point === null;
  const left: Bets = {};
  const outcomes: Outcome[] = [];
  let back = 0;
  let net = 0;
  const win = (id: string, stake: number, paid: number) => {
    const stays = BETS.get(id)!.staysUp;
    if (stays) left[id] = stake;
    back += paid + (stays ? 0 : stake);
    net += paid;
    outcomes.push({ bet: id, outcome: 'win', amount: stake, paid });
  };
  const lose = (id: string, stake: number) => {
    net -= stake;
    outcomes.push({ bet: id, outcome: 'lose', amount: stake });
  };
  /** Wins on its number, loses on a 7, and otherwise stays. */
  const onNumber = (id: string, stake: number, n: number, paid: number) => {
    if (t === n) win(id, stake, paid);
    else if (t === 7) lose(id, stake);
    else left[id] = stake;
  };

  const hits = t === 7 ? [] : before.hits.includes(t as Num) ? before.hits : [...before.hits, t as Num];
  // The craps table's own bets, settled by its rules, which only ask whether there's a point.
  const shared: Bets = {};
  for (const [id, stake] of Object.entries(bets)) {
    if (stake <= 0) continue;
    const b = BETS.get(id)!;
    const n = numberOf(b, point);
    switch (b.kind) {
      case 'pass':
        if (!comeOut) onNumber(id, stake, point, stake);
        else if (t === 7) win(id, stake, stake);
        else left[id] = stake;
        break;
      case 'come':
        if (t === 7) win(id, stake, stake);
        else {
          left[`come${t}`] = stake;
          outcomes.push({ bet: id, outcome: 'travel', amount: stake, to: `come${t}` });
        }
        break;
      case 'come-on':
        onNumber(id, stake, n!, stake);
        break;
      case 'odds':
        // Odds on a Come bet are off on a come-out: whatever the roll decides, they come back.
        if (comeOut && (t === n || t === 7)) {
          back += stake;
          outcomes.push({ bet: id, outcome: 'push', amount: stake });
        } else onNumber(id, stake, n!, (stake * TRUE[n!][0]) / TRUE[n!][1]);
        break;
      case 'place':
      case 'buy':
        // Off on a come-out.
        if (comeOut) left[id] = stake;
        else {
          const [w, s] = (b.kind === 'place' ? PLACE : TRUE)[n!];
          onNumber(id, stake, n!, (stake * w) / s - (b.kind === 'buy' ? stake / BUY_STEP : 0));
        }
        break;
      case 'field':
        if (t === 2 || t === 12) win(id, stake, stake * 2);
        else if ([3, 4, 9, 10, 11].includes(t)) win(id, stake, stake);
        else lose(id, stake);
        break;
      case 'lucky':
        if (t === 7) lose(id, stake);
        else if (LUCKY[id as Lucky].needs.every((x) => hits.includes(x))) win(id, stake, stake * LUCKY[id as Lucky].pays);
        else left[id] = stake;
        break;
      default:
        shared[id] = stake;
    }
  }
  const rest = crapsJudge(shared, comeOut ? null : 4, dice);
  Object.assign(left, rest.left);
  const next = comeOut ? (isNum(t) ? t : null) : t === point || t === 7 ? null : point;
  return {
    roll: { dice, before, outcomes: [...outcomes, ...rest.outcomes], back: back + rest.back, net: net + rest.net },
    after: { point: next, bets: left, hits },
  };
}

const SAY = ['', '', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
/** The machine's call for a roll: "Six, the hard way. The point is six." */
export function call(point: Num | null, [a, b]: Dice): string {
  const t = a + b;
  const name = `${SAY[t]}${a === b && [4, 6, 8, 10].includes(t) ? ', the hard way' : ''}`;
  if (point === null) return t === 7 ? 'Seven, a winner on the come-out!' : `${name}. The point is ${SAY[t].toLowerCase()}.`;
  if (t === 7) return 'Seven out.';
  return t === point ? `${name}. The point is made!` : `${name}.`;
}

// ─── What the browser is shown ──────────────────────────────────────────────

export interface BubbleStats {
  rolls: number;
  /** Rolls they came out ahead on. */
  won: number;
  /** Points made with money on the Pass Line. */
  points: number;
  /** Lucky Roller bets won. */
  lucky: number;
  biggestWin: number;
  net: number;
}

export interface BubblePlayer extends Felt {
  id: string;
  name: string;
  emoji: string | null;
  seat: number;
  npc: false;
  connected: boolean;
  /** Their bankroll, apart from what's on the felt. */
  bank: number;
  /** Rolls so far: the next move must name it, so a late or repeated tap can't roll twice. */
  serial: number;
  /** The roll that made this felt, if it was made at this table. */
  last: BubbleRoll | null;
  /** Recent rolls, newest first. */
  recent: Dice[];
}

export interface BubbleView extends TableCommon {
  game: 'bubble';
  players: BubblePlayer[];
  seats: number;
}
export type { Bets, Dice, Outcome };
export { HARDWAYS, betTotal };
