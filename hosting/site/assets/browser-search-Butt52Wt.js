let worker;
let sequence = 0;
const pending = /* @__PURE__ */ new Map();
function resetWorker(error) {
  const current = worker;
  worker = null;
  current?.terminate();
  for (const job of pending.values()) job.reject(error);
  pending.clear();
}
function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL(
    /* @vite-ignore */
    "/assets/search-worker-CLGbp84S.js",
    import.meta.url
  ), { type: "module" });
  worker.onmessage = ({ data }) => {
    const job = pending.get(data.id);
    if (!job) return;
    if (data.progress) {
      job.onProgress?.(data.progress);
      return;
    }
    pending.delete(data.id);
    if (data.error) job.reject(new Error(data.error));
    else job.resolve(data.result);
  };
  worker.onerror = () => resetWorker(new Error("Не удалось запустить поиск в браузере. Попробуй другой браузер или устройство."));
  worker.onmessageerror = () => resetWorker(new Error("Браузер не смог обработать фото. Попробуй другой файл."));
  return worker;
}
function searchInBrowser(photo, category = "", audience = "auto", color = "auto", cacheKey = "", { signal, onProgress, timeout = 3e5 } = {}) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    let timer;
    const cleanup = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      pending.delete(id);
    };
    const abort = () => resetWorker(new DOMException("Поиск отменён.", "AbortError"));
    if (signal?.aborted) {
      reject(new DOMException("Поиск отменён.", "AbortError"));
      return;
    }
    try {
      const active = getWorker();
      pending.set(id, { onProgress, resolve: (result) => {
        cleanup();
        resolve(result);
      }, reject: (error) => {
        cleanup();
        reject(error);
      } });
      signal?.addEventListener("abort", abort, { once: true });
      timer = setTimeout(() => resetWorker(new Error("Поиск занял слишком много времени. Проверь интернет или попробуй другое устройство.")), timeout);
      active.postMessage({ id, photo, category, audience, color, cacheKey });
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
}
export {
  searchInBrowser
};
