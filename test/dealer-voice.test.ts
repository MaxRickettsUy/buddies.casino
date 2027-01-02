import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { group, makeWav, readScript, readWav, split, tidy } from '../scripts/dealer-voice.ts';

test("the dealer's script gives every recording a name of its own and something to say", () => {
  const takes = readScript(readFileSync(new URL('../docs/dealer-voice-script.md', import.meta.url), 'utf8'));
  const by = Object.fromEntries(takes.map((t) => [t.file, t.text]));
  assert.equal(Object.keys(by).length, takes.length);
  assert.ok(takes.every((t) => /^[a-z0-9-]+$/.test(t.file) && /[.!?]$/.test(t.text)));
  // Takes are numbered only when there's more than one, and wordings take turns.
  assert.equal(by['bets-3'], 'Place your bets.');
  assert.equal(by.shuffle, 'Shuffling up a fresh shoe.');
  assert.deepEqual([by['player-bust-1'], by['player-bust-2'], by['player-bust-3']], ['Too many.', 'Bust.', 'Too many.']);
  // Every card, both as the dealer's first and as one drawn.
  for (const card of ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'j', 'q', 'k', 'a']) assert.ok(by[`shows-${card}`] && by[`card-${card}`], card);
  assert.equal(by['card-10'], 'Ten.');
});

test('a recording loses its silence and comes out as loud as the rest', () => {
  const rate = 24_000;
  const said = (level: number) => Int16Array.from({ length: rate * 2 }, (_, i) => (i > rate * 0.5 && i < rate * 1.2 ? Math.sin(i / 10) * level : 0));
  const [quiet, loud] = [said(1_000), said(30_000)].map((s) => tidy(readWav(makeWav(s, rate)).samples, rate));
  assert.ok(Math.abs(quiet.length / rate - 0.8) < 0.05, `${quiet.length / rate}s`);
  const peak = (s: Int16Array) => s.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
  assert.ok(Math.abs(peak(quiet) / peak(loud) - 1) < 0.05);
  // A faint click in the silence, before or after, isn't kept.
  const clicked = said(10_000);
  for (const at of [0.1, 1.7]) clicked.fill(300, rate * at, rate * (at + 0.01));
  assert.equal(tidy(clicked, rate).length, tidy(said(10_000), rate).length);
  // Nor is a breath taken well before the word.
  const breathy = said(10_000);
  for (let i = rate * 0.1; i < rate * 0.3; i++) breathy[i] = Math.sin(i / 3) * 600;
  assert.equal(tidy(breathy, rate).length, tidy(said(10_000), rate).length);
  assert.throws(() => tidy(new Int16Array(rate), rate), /silent/);
});

test('takes are read in mixed groups, and a short one gets company', () => {
  const takes = readScript(readFileSync(new URL('../docs/dealer-voice-script.md', import.meta.url), 'utf8'));
  const groups = group(takes);
  assert.deepEqual(groups.flat().map((l) => l.file).sort(), takes.map((t) => t.file).sort());
  for (const g of groups) {
    assert.ok(g.length >= 5 && g.length <= 8);
    // Never the cards in a row, nor a line twice.
    assert.ok(g.filter((l) => l.file!.startsWith('card-')).length <= 2);
    assert.equal(new Set(g.map((l) => l.file!.replace(/-[123]$/, ''))).size, g.length);
  }
  const alone = group(takes.filter((t) => t.file === 'bets-2'))[0];
  assert.equal(alone.length, 5);
  assert.deepEqual(alone.filter((l) => l.file).map((l) => l.file), ['bets-2']);
  assert.equal(alone.filter((l) => l.text === 'Place your bets.').length, 1);
});

test('a reading is cut at the silences between lines, not the pauses inside them', () => {
  const rate = 24_000;
  const sound = (...parts: [on: boolean, seconds: number][]) => Int16Array.from(parts.flatMap(([on, s]) => Array.from({ length: s * rate }, (_, i) => (on ? Math.round(Math.sin(i / 10) * 9_000) : 0))));
  // The middle line has a pause in it.
  const lines = split(sound([false, 0.1], [true, 0.5], [false, 0.9], [true, 0.4], [false, 0.3], [true, 0.4], [false, 0.8], [true, 0.6]), rate, ['One.', 'Two. Three.', 'Four.']);
  assert.deepEqual(lines.map((l) => Math.round((tidy(l, rate).length / rate) * 10) / 10), [0.6, 1.2, 0.6]);
  // Pauses too alike to tell apart, and too few of them.
  assert.throws(() => split(sound([true, 0.5], [false, 0.5], [true, 0.5], [false, 0.45], [true, 0.5]), rate, ['One.', 'Two.']), /tell/);
  // Told apart by their sentences, even with the longest pause inside a line.
  const long = split(sound([true, 0.5], [false, 0.5], [true, 0.4], [false, 0.8], [true, 0.4], [false, 0.5], [true, 0.5], [false, 0.2]), rate, ['One.', 'Two. Three.', 'Four.']);
  assert.deepEqual(long.map((l) => Math.round((tidy(l, rate).length / rate) * 10) / 10), [0.6, 1.7, 0.6]);
  assert.throws(() => split(sound([true, 0.5], [false, 0.5], [true, 0.5]), rate, ['One.', 'Two.', 'Three.']), /tell/);
});
