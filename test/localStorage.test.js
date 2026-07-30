import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localStorage } from '../src/lib/storage/localStorage.js';

test('local storage: save/read/exists/remove fazem round-trip correto', async () => {
  const key = `test/roundtrip-${Date.now()}.bin`;
  const original = Buffer.from('conteúdo de teste', 'utf8');

  assert.equal(await localStorage.exists(key), false);

  await localStorage.save(key, original);
  assert.equal(await localStorage.exists(key), true);

  const read = await localStorage.read(key);
  assert.ok(read.equals(original));

  await localStorage.remove(key);
  assert.equal(await localStorage.exists(key), false);
});
