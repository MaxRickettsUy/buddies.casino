/**
 * Makes the dealer's voice lines with Google's text to speech, from the tables in
 * docs/dealer-voice-script.md: one file for each take, in src/sounds/dealer. Several lines are
 * read in one go and cut apart, because a word asked for by itself comes out in any old mood. Lines
 * that already have a file are skipped, so it can be stopped and run again. Needs a Mac (afconvert)
 * and a Gemini API key, as GEMINI_API_KEY in .env.local. docs/dealer-voice-script.md says how.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(root, 'docs/dealer-voice-script.md');
const OUT = path.join(root, 'src/sounds/dealer');

const MODEL = 'gemini-3.8-flash-tts';
const VOICE = 'Zubenelgenubi';
const STYLE = 'A relaxed, seasoned blackjack dealer. Warm, dry, quick, never theatrical.';
const API = process.env.GEMINI_API_URL ?? 'https://generativelanguage.googleapis.com/v1beta/interactions';

export interface Take {
  /** The file's name, without its ending: `bets-2`. */
  file: string;
  /** The line it's a take of: `bets`. */
  line: string;
  text: string;
}

const NUMBERS = ['Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

/** Every recording the script's tables ask for. Wordings separated by a slash take turns. */
export function readScript(markdown: string): Take[] {
  const takes: Take[] = [];
  for (const row of markdown.split('\n')) {
    const cells = row.split('|').map((c) => c.trim());
    const names = Array.from((cells[1] ?? '').matchAll(/`([^`]+)`/g), (m) => m[1]);
    if (!row.startsWith('|') || !names.length) continue;
    // `card-2` to `card-10` is one row for nine files.
    if (names.length === 2) {
      NUMBERS.forEach((word, i) => takes.push({ file: `card-${i + 2}`, line: `card-${i + 2}`, text: `${word}.` }));
      continue;
    }
    const wordings = Array.from(cells[2].matchAll(/"([^"]+)"/g), (m) => m[1]);
    if (!wordings.length) throw new Error(`No line to say for ${names[0]} in ${path.basename(SCRIPT)}.`);
    const count = Number(cells[3]) || 1;
    for (let i = 0; i < count; i++) takes.push({ file: count > 1 ? `${names[0]}-${i + 1}` : names[0], line: names[0], text: wordings[i % wordings.length] });
  }
  return takes;
}

/** How many lines are read in one go, and the fewest that still sound like a dealer at work. */
const GROUP = 8;
const FEWEST = 5;
/** Read before too short a group to give it company, and thrown away. */
const ROUND = ['Place your bets.', 'Dealer shows a seven.', 'Dealer busts!', 'Blackjack!', 'Queen.'];

/** A line to read, and the file it's for, if it's kept. */
export interface Line {
  text: string;
  file?: string;
}

/**
 * Shares the takes out into readings. Neighbours in the script go to different ones, or he'd count
 * the cards off like a list and say a line's takes the same way.
 */
export function group(takes: Take[]): Line[][] {
  const groups: Line[][] = Array.from({ length: Math.ceil(takes.length / GROUP) }, () => []);
  takes.forEach((t, i) => groups[i % groups.length].push(t));
  return groups.map((g) => [...ROUND.filter((text) => !g.some((l) => l.text === text)).slice(0, Math.max(0, FEWEST - g.length)).map((text) => ({ text })), ...g]);
}

/** The samples in a WAV file of 16-bit mono, and how many there are a second. */
export function readWav(wav: Buffer): { samples: Int16Array; rate: number } {
  if (wav.toString('latin1', 0, 4) !== 'RIFF') throw new Error("The reply isn't a WAV file.");
  let rate = 0;
  for (let at = 12; at + 8 <= wav.length; ) {
    const id = wav.toString('latin1', at, at + 4);
    const size = wav.readUInt32LE(at + 4);
    if (id === 'fmt ') {
      if (wav.readUInt16LE(at + 10) !== 1 || wav.readUInt16LE(at + 22) !== 16) throw new Error("The reply isn't 16-bit mono.");
      rate = wav.readUInt32LE(at + 12);
    }
    if (id === 'data') {
      // The length can be left open in a file made as it's sent.
      const end = Math.min(wav.length, at + 8 + size);
      const samples = new Int16Array(Math.floor((end - at - 8) / 2));
      for (let i = 0; i < samples.length; i++) samples[i] = wav.readInt16LE(at + 8 + i * 2);
      return { samples, rate };
    }
    at += 8 + size + (size % 2);
  }
  throw new Error('The reply has no sound in it.');
}

export function makeWav(samples: Int16Array, rate: number): Buffer {
  const wav = Buffer.alloc(44 + samples.length * 2);
  wav.write('RIFF', 0, 'latin1');
  wav.writeUInt32LE(36 + samples.length * 2, 4);
  wav.write('WAVEfmt ', 8, 'latin1');
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36, 'latin1');
  wav.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => wav.writeInt16LE(s, 44 + i * 2));
  return wav;
}

/** Loudness is measured over windows this long, in seconds. */
const WINDOW = 0.01;
/** Quieter than this beside the loudest moment is silence (about -34 dB). */
const SILENT = 0.02;
/** A sound shorter than CLICK with at least APART of silence either side is a click, in seconds. */
const CLICK = 0.05;
const APART = 0.15;
/** A sound set apart at either end and quieter than this beside the loudest moment is a breath. */
const BREATH = 0.15;
/** What the spoken part is brought to, and the most any moment may reach, of full scale. */
const LEVEL = 0.12;
const PEAK = 0.9;

/** How loud each window is, and whether it's part of the speech. */
function listen(samples: Int16Array, rate: number) {
  const size = Math.max(1, Math.round(rate * WINDOW));
  const loud: number[] = [];
  for (let at = 0; at < samples.length; at += size) {
    let sum = 0;
    const end = Math.min(samples.length, at + size);
    for (let i = at; i < end; i++) sum += (samples[i] / 32768) ** 2;
    loud.push(Math.sqrt(sum / (end - at)));
  }
  const top = loud.reduce((a, l) => Math.max(a, l), 0);
  if (top < 0.002) throw new Error('The reply is silent.');

  // Stretches of sound with silence between them, leaving out any too short to be speech.
  const stretches: { from: number; to: number }[] = [];
  loud.forEach((l, i) => {
    if (l <= top * SILENT) return;
    const last = stretches[stretches.length - 1];
    if (last && i - last.to <= APART / WINDOW) last.to = i;
    else stretches.push({ from: i, to: i });
  });
  return { size, loud, quiet: top * SILENT, stretches: stretches.filter((s) => s.to - s.from >= CLICK / WINDOW) };
}

/** Cuts a reading into its lines, at the longest silences. Refuses if it's not plain which those are. */
export function split(samples: Int16Array, rate: number, lines: string[]): Int16Array[] {
  const count = lines.length;
  const { size, stretches } = listen(samples, rate);
  const gaps = stretches.slice(1).map((s, i) => ({ long: s.from - stretches[i].to, middle: Math.round((s.from + stretches[i].to) / 2) * size }));
  gaps.sort((a, b) => b.long - a.long);
  let cuts = gaps.slice(0, count - 1);
  // A pause inside a line ("No blackjack. Play on.") has to be well short of the ones between lines.
  const inside = gaps[count - 1]?.long ?? 0;
  if (cuts.length < count - 1 || (cuts.length && inside > cuts[cuts.length - 1].long * 0.75)) {
    // Unless there's a stretch of sound for every sentence, when counting them off says which is which.
    const sentences = lines.map((l) => l.split(/[.!?]\s+/).length);
    if (stretches.length !== sentences.reduce((a, n) => a + n, 0)) throw new Error(`Couldn't tell its ${count} lines apart.`);
    let next = 0;
    cuts = sentences.slice(0, -1).map((n) => {
      next += n;
      return { long: 0, middle: Math.round((stretches[next].from + stretches[next - 1].to) / 2) * size };
    });
  }
  const at = [0, ...cuts.map((c) => c.middle).sort((a, b) => a - b), samples.length];
  return at.slice(1).map((end, i) => samples.slice(at[i], end));
}

/** Cuts the silence at each end, leaving a breath of it, and evens out the volume. */
export function tidy(samples: Int16Array, rate: number): Int16Array {
  const { size, loud, quiet, stretches } = listen(samples, rate);
  if (!stretches.length) throw new Error('The reply is silent.');
  // `quiet` is SILENT of the loudest moment.
  const breath = (s: { from: number; to: number }) => loud.slice(s.from, s.to + 1).every((l) => l < (quiet / SILENT) * BREATH);
  while (stretches.length > 1 && breath(stretches[0])) stretches.shift();
  while (stretches.length > 1 && breath(stretches[stretches.length - 1])) stretches.pop();
  const [first, last] = [stretches[0].from, stretches[stretches.length - 1].to];
  const from = Math.max(0, (first - 2) * size);
  const to = Math.min(samples.length, (last + 9) * size);

  const heard = loud.slice(first, last + 1).filter((l) => l > quiet);
  const level = Math.sqrt(heard.reduce((a, l) => a + l * l, 0) / heard.length);
  const part = samples.subarray(from, to);
  const peak = part.reduce((a, s) => Math.max(a, Math.abs(s)), 1) / 32768;
  const gain = Math.min(LEVEL / level, PEAK / peak);
  // Eased in and out over a moment, so neither end clicks.
  const ease = Math.min(size, part.length >> 1);
  return part.map((s, i) => Math.round(s * gain * Math.min(1, (i + 1) / ease, (part.length - i) / ease)));
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Reply {
  steps?: { type?: string; content?: { type?: string; data?: string }[] }[];
  error?: { message?: string };
}

/** One reading. Waits and asks again when it's told to slow down or the server trips. */
async function say(text: string, { key, voice, style }: { key: string; voice: string; style: string }): Promise<Buffer> {
  for (let tries = 1; ; tries++) {
    const res = await fetch(API, {
      method: 'POST',
      // The key goes in a header, never the address, which gets logged.
      headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        input: [{ type: 'user_input', content: [{ type: 'text', text, ...(style ? { annotations: [{ type: 'speech_metadata', style }] } : {}) }] }],
        response_format: { type: 'audio' },
        generation_config: { speech_config: [{ voice }] },
      }),
      signal: AbortSignal.timeout(120_000),
    });
    const reply = (await res.json().catch(() => ({}))) as Reply;
    if (res.ok) {
      const sound = (reply.steps ?? []).filter((s) => s.type === 'model_output').flatMap((s) => s.content ?? []).filter((c) => c.type === 'audio' && c.data);
      const data = sound[sound.length - 1]?.data;
      if (data) return Buffer.from(data, 'base64');
    }
    const why = reply.error?.message ?? (res.ok ? 'it sent no sound' : `it answered ${res.status}`);
    const asked = Number(res.headers.get('retry-after')) * 1000;
    // A wait of hours is the day's limit, which asking again won't change.
    const again = asked <= 65_000 && (res.ok || res.status === 429 || res.status >= 500);
    if (!again || tries === 4) throw new Error(why);
    await wait(asked || (res.status === 429 ? 20_000 : 2_000) * tries);
  }
}

const HELP = `pnpm voice [lines] [options]

  pnpm voice                   every line that has no file yet
  pnpm voice bets shows-7      only these lines
  pnpm voice bets --again      make them again, over the files there are
  pnpm voice --list            say what would be made, and make nothing

  --from <file>    cut up a recording made elsewhere, such as AI Studio, instead of making one:
                   name the takes in the order they're said (a WAV file)
  --voice <name>   another voice (${VOICE})
  --style <words>  another delivery, or "" for none (${STYLE})`;

async function main() {
  const { values: o, positionals: asked } = parseArgs({
    allowPositionals: true,
    options: { again: { type: 'boolean' }, list: { type: 'boolean' }, from: { type: 'string' }, help: { type: 'boolean', short: 'h' }, voice: { type: 'string', default: VOICE }, style: { type: 'string', default: STYLE } },
  });
  if (o.help) return console.log(HELP);

  const all = readScript(readFileSync(SCRIPT, 'utf8'));
  const unknown = asked.filter((a) => !all.some((t) => t.line === a || t.file === a));
  if (unknown.length) throw new Error(`Not in the script: ${unknown.join(', ')}. See pnpm voice --list.`);
  // Replacing every file at once is more likely a slip than a wish.
  if (o.again && !asked.length) throw new Error('Name the lines to make again, such as: pnpm voice bets --again');

  // Which take each piece is has to be plain, and naming it is asking for it to be replaced.
  if (o.from && (!asked.length || asked.some((a) => !all.some((t) => t.file === a)))) throw new Error('Name the takes in the recording, in order, such as: --from read.wav bets-1 shows-7');

  const fileOf = (t: Take) => path.join(OUT, `${t.file}.m4a`);
  const wanted = all.filter((t) => !asked.length || asked.includes(t.line) || asked.includes(t.file));
  const todo = wanted.filter((t) => o.again || !existsSync(fileOf(t)));
  if (o.list) {
    for (const t of todo) console.log(`${t.file.padEnd(20)} ${t.text}`);
    return console.log(`${todo.length} to make, ${wanted.length - todo.length} made already. That's ${group(todo).length} readings.`);
  }
  if (!todo.length && !o.from) return console.log('Every line has its file already.');

  const readings = group(todo);
  mkdirSync(OUT, { recursive: true });
  const tmp = mkdtempSync(path.join(tmpdir(), 'dealer-voice-'));
  let made = 0;
  /** Cuts a reading up and saves the lines that are kept. Nothing is saved unless they all come apart. */
  const save = (wavFile: Buffer, lines: Line[]) => {
    const { samples, rate } = readWav(wavFile);
    const clips = split(samples, rate, lines.map((l) => l.text)).map((s) => tidy(s, rate));
    lines.forEach(({ file, text }, i) => {
      if (!file) return;
      const [wav, m4a] = [path.join(tmp, 'take.wav'), path.join(tmp, 'take.m4a')];
      writeFileSync(wav, makeWav(clips[i], rate));
      execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '48000', wav, m4a]);
      // Written under another name first, so a file that's there is always whole.
      const to = path.join(OUT, `${file}.m4a`);
      writeFileSync(`${to}.part`, readFileSync(m4a));
      renameSync(`${to}.part`, to);
      made++;
      const seconds = clips[i].length / rate;
      console.log(`${file.padEnd(20)} ${seconds.toFixed(1)}s  ${text}${seconds > 3 ? '   (long: have a listen)' : ''}`);
    });
  };
  try {
    if (o.from) return save(readFileSync(o.from), asked.map((a) => all.find((t) => t.file === a)!));

    const env = path.join(root, '.env.local');
    if (existsSync(env)) process.loadEnvFile(env);
    const key = process.env.GEMINI_API_KEY?.trim();
    if (!key) throw new Error('No API key. Put GEMINI_API_KEY=... in .env.local (docs/dealer-voice-script.md says how).');
    for (const [i, lines] of readings.entries()) {
      const reading = await say(lines.map((l) => l.text).join('\n'), { key, voice: o.voice, style: o.style });
      try {
        save(reading, lines);
      } catch (e) {
        // One bad reading doesn't stop the rest; its lines are still missing, so they're made next time.
        const kept = `dealer-read-${i + 1}.wav`;
        writeFileSync(path.join(root, kept), reading);
        console.log(`Skipped a reading: ${(e as Error).message} It's in ${kept}, for: ${lines.map((l) => l.text).join(' ')}`);
      }
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
    console.log(`${made} made, ${(o.from ? asked : todo).length - made} left. They're in src/sounds/dealer.`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main().catch((e: Error) => {
    console.error(`Stopped: ${e.message}`);
    process.exitCode = 1;
  });
