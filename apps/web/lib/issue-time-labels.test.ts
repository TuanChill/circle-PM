import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatTimeInStatus } from './issue-time-labels';

const now = Date.parse('2026-12-02T12:00:00.000Z');
const ago = (ms: number) => new Date(now - ms).toISOString();
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe('formatTimeInStatus', () => {
   it('uses the largest whole unit', () => {
      assert.equal(formatTimeInStatus(ago(30_000), now), '<1m');
      assert.equal(formatTimeInStatus(ago(5 * MINUTE), now), '5m');
      assert.equal(formatTimeInStatus(ago(3 * HOUR), now), '3h');
      assert.equal(formatTimeInStatus(ago(2 * DAY), now), '2d');
      assert.equal(formatTimeInStatus(ago(15 * DAY), now), '2w');
      assert.equal(formatTimeInStatus(ago(70 * DAY), now), '2mo');
      assert.equal(formatTimeInStatus(ago(400 * DAY), now), '1y');
   });

   it('returns nothing for missing, invalid, or future timestamps', () => {
      assert.equal(formatTimeInStatus(undefined, now), undefined);
      assert.equal(formatTimeInStatus('not a date', now), undefined);
      assert.equal(formatTimeInStatus(new Date(now + HOUR).toISOString(), now), undefined);
   });
});
