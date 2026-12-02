// Run inference and ranking off the main UI thread; only one search at a time.
let worker;
let sequence = 0;
const pending = new Map();
function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./search-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    const job = pending.get(data.id);
    if (!job) return;
    pending.delete(data.id);
    if (data.error) job.reject(new Error(data.error));
    else job.resolve(data.result);
  };
  worker.onerror = () => {
    for (const job of pending.values()) job.reject(new Error('Не удалось запустить поиск в браузере. Попробуй другой браузер или устройство.'));
    pending.clear();
    worker.terminate(); worker = null;
  };
  return worker;
}
export function searchInBrowser(photo, category = '', audience = 'auto', color = 'auto', cacheKey = '') {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    try {
      const active = getWorker();
      pending.set(id, { resolve, reject });
      active.postMessage({ id, photo, category, audience, color, cacheKey });
    } catch (error) { pending.delete(id); reject(error); }
  });
}
