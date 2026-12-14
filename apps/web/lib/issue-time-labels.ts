const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const UNITS: Array<[suffix: string, size: number]> = [
   ['y', 365 * DAY],
   ['mo', 30 * DAY],
   ['w', 7 * DAY],
   ['d', DAY],
   ['h', HOUR],
   ['m', MINUTE],
];

/** Compact duration since `since` (e.g. "3d"), or undefined when it is missing or in the future. */
export function formatTimeInStatus(since: string | undefined, now: number = Date.now()) {
   const start = since ? Date.parse(since) : NaN;
   if (!Number.isFinite(start) || start > now) return undefined;
   const elapsed = now - start;
   for (const [suffix, size] of UNITS) {
      if (elapsed >= size) return `${Math.floor(elapsed / size)}${suffix}`;
   }
   return '<1m';
}
