import assert from 'node:assert/strict';
import { createExchangeRateService } from '../server/search/exchange.js';
let now = 1_000_000_000;
let calls = 0;
let failing = false;
const rows = [
  { Cur_Abbreviation: 'USD', Cur_Scale: 1, Cur_OfficialRate: 3.2, Date: '2026-12-02T00:00:00' },
  { Cur_Abbreviation: 'RUB', Cur_Scale: 100, Cur_OfficialRate: 3.7, Date: '2026-12-02T00:00:00' },
];
const fetcher = async () => { calls++; if (failing) throw Error('offline'); return { ok: true, json: async () => rows }; };
const service = createExchangeRateService({ fetcher, now: () => now });
const [a, b] = await Promise.all([service.getRates(), service.getRates()]);
assert.equal(calls, 1);
assert.equal(a.rates.USD, 3.2);
assert.ok(Math.abs(a.rates.RUB - 0.037) < 1e-12);
assert.equal(a.rates.BYN, 1);
assert.deepEqual(a, b);
assert.equal(a.stale, false);
assert.equal((await service.getRates()).date, '2026-12-02');
assert.equal(calls, 1);
now += 4 * 60 * 60 * 1000 + 1;
failing = true;
assert.equal((await service.getRates()).stale, true);
assert.equal(calls, 2);
assert.equal((await service.getRates()).stale, true);
assert.equal(calls, 2); // retry is throttled
now += 73 * 60 * 60 * 1000;
assert.equal(await service.getRates(), null);
const invalid = createExchangeRateService({ fetcher: async () => ({ ok: true, json: async () => [{ Cur_Abbreviation: 'USD', Cur_Scale: 0, Cur_OfficialRate: 3, Date: '2026-12-02' }] }), now: () => now });
assert.equal(await invalid.getRates(), null);
console.log('PASS: rates cache, scaling, stale fallback and unavailable handling');
