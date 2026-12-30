import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apply } from './sync.js';
const msg = id => ({ id, data: { orbistatsId: 'A', dataType: 'Livescore' } });
test('ignores duplicates and stale messages, advances cursor', () => {
  const s = apply({ cursor: 0, records: {} }, { cursor: 5, messages: [msg(5), msg(4), msg(5)] });
  assert.equal(s.records['A:Livescore'].order, 5);
  assert.equal(s.cursor, 5);
});
