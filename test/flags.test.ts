import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { vaultEnabled, withFlags } from '../server/flags.ts';

describe('the Vault switch', () => {
  test('is off in production until VAULT_ENABLED turns it on', () => {
    const prod = (v?: string) => vaultEnabled({ NODE_ENV: 'production', VAULT_ENABLED: v });
    assert.equal(prod(), false);
    for (const v of ['', ' ', '0', 'false', 'off', 'no', 'ture']) assert.equal(prod(v), false, JSON.stringify(v));
    for (const v of ['1', 'true', 'TRUE', ' on ', 'yes']) assert.equal(prod(v), true, v);
  });

  test('is on in development unless switched off', () => {
    assert.equal(vaultEnabled({}), true);
    assert.equal(vaultEnabled({ VAULT_ENABLED: 'false' }), false);
  });

  test('marks the page only when the Vault is open', () => {
    const html = '<html><head></head><body></body></html>';
    assert.equal(withFlags(html, false), html);
    assert.match(withFlags(html, true), /<meta name="vault" content="on" \/>\s*<\/head>/);
  });
});
