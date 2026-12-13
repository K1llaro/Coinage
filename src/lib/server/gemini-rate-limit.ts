/**
 * Free-tier Gemini 3.5 Flash-Lite allows 15 requests per minute. Keep the
 * transaction pipeline at five in flight and never start more than 15 calls
 * in a rolling minute. This is deliberately per local process; Centuro runs
 * one local server for one person.
 */
const MAX_CONCURRENT = 5;
const MAX_PER_MINUTE = 15;
const WINDOW_MS = 60_000;

let active = 0;
let wakeTimer: ReturnType<typeof setTimeout> | null = null;
const starts: number[] = [];
const waiters: Array<() => void> = [];

function pump() {
  const now = Date.now();
  while (starts.length > 0 && now - starts[0] >= WINDOW_MS) {
    starts.shift();
  }

  while (
    waiters.length > 0 &&
    active < MAX_CONCURRENT &&
    starts.length < MAX_PER_MINUTE
  ) {
    active += 1;
    starts.push(now);
    waiters.shift()?.();
  }

  if (waiters.length > 0 && !wakeTimer) {
    const wait =
      starts.length >= MAX_PER_MINUTE
        ? Math.max(10, starts[0] + WINDOW_MS - Date.now())
        : 50;
    wakeTimer = setTimeout(() => {
      wakeTimer = null;
      pump();
    }, wait);
  }
}

async function acquire(): Promise<void> {
  await new Promise<void>((resolve) => {
    waiters.push(resolve);
    pump();
  });
}

export async function withGeminiSlot<T>(task: () => Promise<T>): Promise<T> {
  await acquire();
  try {
    return await task();
  } finally {
    active = Math.max(0, active - 1);
    pump();
  }
}
