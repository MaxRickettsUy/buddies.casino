import { moulds } from './mould.ts';

/** Shapes Brock out of the page's way: it's most of a second's work, and several on a phone. */
self.onmessage = ({ data }: MessageEvent<number[][]>) => {
  const made = moulds(data);
  const parts = Object.values(made).flatMap((m) => Object.values(m).map((a: ArrayBufferView) => a.buffer));
  (self as unknown as { postMessage(m: unknown, t: ArrayBufferLike[]): void }).postMessage(made, parts);
};
