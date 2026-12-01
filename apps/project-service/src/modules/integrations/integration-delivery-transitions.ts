import type { IntegrationDelivery } from '../../data-access';

/** Deliveries are given up after this many failed attempts. */
export const MAX_DELIVERY_ATTEMPTS = 10;
/** A bulk operation is bundled only after no new event arrived for this long. */
export const BUNDLE_QUIET_WINDOW_SECONDS = 5;
/** ...but a bundle is never held back longer than this, however busy the operation. */
export const BUNDLE_MAX_WAIT_SECONDS = 60;
/** Upper bound of deliveries merged into one bundle message. */
export const MAX_BUNDLE_SIZE = 200;
/** Delivered/abandoned rows and their events are purged after this many days. */
export const RETENTION_DAYS = 30;

const BASE_RETRY_DELAY_MS = 10_000;
const MAX_RETRY_DELAY_MS = 60 * 60 * 1000;
/** Outages are retried indefinitely but often, so delivery resumes soon after recovery. */
const MAX_KEEP_RETRYING_DELAY_MS = 5 * 60 * 1000;

export function clampClaimLimit(limit: number | undefined): number {
  return Math.max(1, Math.min(Number(limit) || 10, 20));
}

export function clampLeaseSeconds(leaseSeconds: number | undefined): number {
  return Math.max(15, Math.min(Number(leaseSeconds) || 60, 300));
}

/** Exponential backoff that never retries earlier than the channel asked (`retry_after`). */
export function retryDelayMs(attempts: number, retryAfterSeconds = 0): number {
  const exponential = Math.min(
    BASE_RETRY_DELAY_MS * 2 ** Math.max(0, attempts - 1),
    MAX_RETRY_DELAY_MS,
  );
  return Math.max(exponential, Math.max(0, retryAfterSeconds) * 1000);
}

export function acknowledgeDelivery(delivery: IntegrationDelivery, now: Date): void {
  delivery.status = 'sent';
  delivery.sentAt = now;
  delivery.leaseOwner = null;
  delivery.leaseUntil = null;
  delivery.nextAttemptAt = null;
  delivery.lastErrorCode = null;
}

export function failDelivery(
  delivery: IntegrationDelivery,
  now: Date,
  failure: {
    errorCode: string;
    retryable: boolean;
    retryAfterSeconds?: number;
    keepRetrying?: boolean;
  },
): void {
  delivery.leaseOwner = null;
  delivery.leaseUntil = null;
  delivery.lastErrorCode = sanitizeErrorCode(failure.errorCode);
  if (failure.retryable && failure.keepRetrying) {
    const retryAfterMs = Math.max(0, failure.retryAfterSeconds ?? 0) * 1000;
    delivery.nextAttemptAt = new Date(
      now.getTime() +
        Math.max(
          Math.min(retryDelayMs(delivery.attempts), MAX_KEEP_RETRYING_DELAY_MS),
          retryAfterMs,
        ),
    );
    return;
  }
  if (failure.retryable && delivery.attempts < MAX_DELIVERY_ATTEMPTS) {
    delivery.nextAttemptAt = new Date(
      now.getTime() + retryDelayMs(delivery.attempts, failure.retryAfterSeconds),
    );
    return;
  }
  delivery.status = 'failed';
  delivery.nextAttemptAt = null;
}

export function cancelDelivery(delivery: IntegrationDelivery, errorCode: string): void {
  delivery.status = 'cancelled';
  delivery.leaseOwner = null;
  delivery.leaseUntil = null;
  delivery.nextAttemptAt = null;
  delivery.lastErrorCode = sanitizeErrorCode(errorCode);
}

/** Error codes come from adapters; keep them short and free of message content. */
export function sanitizeErrorCode(errorCode: string | undefined): string {
  const cleaned = (errorCode ?? '').replace(/[^\w.:-]/g, '_').slice(0, 80);
  return cleaned || 'unknown_error';
}
