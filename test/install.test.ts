import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installWay } from '../src/install.ts';

const UA = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
  iphoneChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0.0.0 Mobile/15E148 Safari/604.1',
  instagram: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 390.0.0.0',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',
  android: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
  androidApp: 'Mozilla/5.0 (Linux; Android 15; Pixel 9 Build/AP3A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36',
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
};
const way = (userAgent: string, over = {}) => installWay({ userAgent, maxTouchPoints: 5, installed: false, canPrompt: false, ...over });

test('each browser gets its own way to add the game', () => {
  assert.equal(way(UA.iphone), 'ios');
  assert.equal(way(UA.iphoneChrome), 'ios');
  assert.equal(way(UA.android), 'android');
  assert.equal(way(UA.android, { canPrompt: true }), 'button');
  assert.equal(way(UA.windows, { maxTouchPoints: 0, canPrompt: true }), 'button');
});

test('an iPad, which calls itself a Mac, is told apart by its touch screen', () => {
  assert.equal(way(UA.mac), 'ios');
  assert.equal(way(UA.mac, { maxTouchPoints: 0 }), null);
});

test('nothing is said where it would be no use', () => {
  assert.equal(way(UA.instagram), null, 'inside another app on an iPhone');
  assert.equal(way(UA.androidApp), null, 'inside another app on Android');
  assert.equal(way(UA.windows, { maxTouchPoints: 0 }), null, 'a computer that made no offer');
  for (const ua of Object.values(UA)) assert.equal(way(ua, { installed: true, canPrompt: true }), null, 'already added');
});
