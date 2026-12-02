// Official daily NBRB rates, BYN per one unit of foreign currency.
// A stale cached response remains explicitly marked as such; no invented exchange rate is used.
const URL = 'https://api.nbrb.by/exrates/rates?periodicity=0';
const CACHE_MS = 4 * 60 * 60 * 1000;
const RETRY_MS = 60 * 1000;
const MAX_STALE_MS = 72 * 60 * 60 * 1000;

export function createExchangeRateService({ fetcher = fetch, now = Date.now } = {}) {
  let cache = null;
  let pending = null;
  let nextAttempt = 0;
  async function getRates() {
    const timestamp = now();
    if (cache && timestamp - cache.fetchedAt < CACHE_MS) return { ...cache, stale: false };
    if (pending) return pending;
    if (timestamp < nextAttempt) return cache && timestamp - cache.fetchedAt <= MAX_STALE_MS ? { ...cache, stale: true } : null;
    pending = (async () => {
      try {
        const response = await fetcher(URL, { signal: AbortSignal.timeout(5000), headers: { Accept: 'application/json' } });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const rows = await response.json();
        if (!Array.isArray(rows)) throw new Error('Unexpected rate response');
        const rates = { BYN: 1 }, dates = [];
        for (const row of rows) {
          if (!['USD', 'RUB', 'EUR'].includes(row.Cur_Abbreviation)) continue;
          const scale = Number(row.Cur_Scale), official = Number(row.Cur_OfficialRate);
          if (!(scale > 0 && official > 0) || !/^\d{4}-\d{2}-\d{2}/.test(row.Date || '')) continue;
          rates[row.Cur_Abbreviation] = official / scale;
          dates.push(row.Date.slice(0, 10));
        }
        if (!rates.USD || !dates.length) throw new Error('Missing USD rate');
        cache = { rates, date: dates.sort()[0], fetchedAt: now(), source: 'НБ РБ' };
        nextAttempt = 0;
        return { ...cache, stale: false };
      } catch (error) {
        console.error('[exchange]', error.message);
        nextAttempt = now() + RETRY_MS;
        return cache && now() - cache.fetchedAt <= MAX_STALE_MS ? { ...cache, stale: true } : null;
      } finally { pending = null; }
    })();
    return pending;
  }
  return { getRates };
}
export const exchangeRates = createExchangeRateService();
