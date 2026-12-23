import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { testTools, vaultEnabled, withFlags } from '../server/flags.ts';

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
});

describe('the test tools switch', () => {
  const staging = { NODE_ENV: 'production', RAILWAY_ENVIRONMENT_NAME: 'staging', RAILWAY_GIT_BRANCH: 'staging' };

  test('is off on staging until TEST_TOOLS turns it on, and on in development', () => {
    assert.equal(testTools(staging), false);
    assert.equal(testTools({ ...staging, TEST_TOOLS: 'ture' }), false);
    assert.equal(testTools({ ...staging, TEST_TOOLS: ' True ' }), true);
    assert.equal(testTools({}), true);
    assert.equal(testTools({ TEST_TOOLS: 'false' }), false);
  });

  test('never comes on in production, whatever the variable says', () => {
    assert.equal(testTools({ ...staging, TEST_TOOLS: 'true', RAILWAY_ENVIRONMENT_NAME: 'Production' }), false);
    assert.equal(testTools({ ...staging, TEST_TOOLS: 'true', RAILWAY_GIT_BRANCH: 'production' }), false);
  });
});

test('the page is marked only with what is switched on', () => {
  const html = '<html><head></head><body></body></html>';
  assert.equal(withFlags(html, { vault: false, testTools: false }), html);
  const vault = withFlags(html, { vault: true, testTools: false });
  assert.match(vault, /<meta name="vault" content="on" \/>\s*<\/head>/);
  assert.doesNotMatch(vault, /test-tools/);
  assert.match(withFlags(html, { vault: false, testTools: true }), /<meta name="test-tools" content="on" \/>\s*<\/head>/);
});
