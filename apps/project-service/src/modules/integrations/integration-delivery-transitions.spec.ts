import {
  acknowledgeDelivery,
  cancelDelivery,
  clampClaimLimit,
  clampLeaseSeconds,
  failDelivery,
  MAX_DELIVERY_ATTEMPTS,
  retryDelayMs,
  sanitizeErrorCode,
} from './integration-delivery-transitions';
import type { IntegrationDelivery } from '../../data-access';

const now = new Date('2026-12-01T00:00:00.000Z');

// Entities are ESM-decorated and not loadable by jest; transitions only touch plain fields.
function leasedDelivery(attempts: number): IntegrationDelivery {
  return {
    id: 'delivery',
    eventId: 'event',
    subscriptionId: 'subscription',
    channel: 'telegram',
    status: 'pending',
    attempts,
    leaseOwner: 'worker',
    leaseUntil: new Date(now.getTime() + 60_000),
    createdAt: now,
    updatedAt: now,
  } as IntegrationDelivery;
}

describe('integration delivery transitions', () => {
  it('backs off exponentially, caps at one hour, and honours retry_after', () => {
    expect(retryDelayMs(1)).toBe(10_000);
    expect(retryDelayMs(3)).toBe(40_000);
    expect(retryDelayMs(30)).toBe(3_600_000);
    expect(retryDelayMs(1, 90)).toBe(90_000);
  });

  it('acknowledges by marking sent and releasing the lease', () => {
    const delivery = leasedDelivery(1);
    acknowledgeDelivery(delivery, now);
    expect(delivery).toMatchObject({ status: 'sent', sentAt: now, leaseOwner: null });
  });

  it("never gives up on outages that are not the destination's fault", () => {
    const delivery = leasedDelivery(MAX_DELIVERY_ATTEMPTS + 5);
    failDelivery(delivery, now, {
      errorCode: 'telegram_network',
      retryable: true,
      keepRetrying: true,
    });
    expect(delivery.status).toBe('pending');
    expect(delivery.nextAttemptAt).toEqual(new Date(now.getTime() + 5 * 60_000));

    const limited = leasedDelivery(MAX_DELIVERY_ATTEMPTS + 5);
    failDelivery(limited, now, {
      errorCode: 'telegram_429',
      retryable: true,
      retryAfterSeconds: 900,
      keepRetrying: true,
    });
    expect(limited.nextAttemptAt).toEqual(new Date(now.getTime() + 900_000));
  });

  it('schedules a retry for retryable failures below the attempt limit', () => {
    const delivery = leasedDelivery(2);
    failDelivery(delivery, now, {
      errorCode: '429',
      retryable: true,
      retryAfterSeconds: 3,
    });
    expect(delivery.status).toBe('pending');
    expect(delivery.nextAttemptAt?.getTime()).toBe(now.getTime() + 20_000);
    expect(delivery.leaseOwner).toBeNull();
    expect(delivery.lastErrorCode).toBe('429');
  });

  it('gives up on permanent failures and after the attempt limit', () => {
    const permanent = leasedDelivery(1);
    failDelivery(permanent, now, { errorCode: '400', retryable: false });
    expect(permanent.status).toBe('failed');

    const exhausted = leasedDelivery(MAX_DELIVERY_ATTEMPTS);
    failDelivery(exhausted, now, { errorCode: '500', retryable: true });
    expect(exhausted.status).toBe('failed');
  });

  it('cancels and sanitizes error codes', () => {
    const delivery = leasedDelivery(1);
    cancelDelivery(delivery, 'bot removed <script>');
    expect(delivery.status).toBe('cancelled');
    expect(delivery.lastErrorCode).toBe('bot_removed__script_');
    expect(sanitizeErrorCode('')).toBe('unknown_error');
    expect(sanitizeErrorCode('x'.repeat(200))).toHaveLength(80);
  });

  it('clamps claim inputs', () => {
    expect(clampClaimLimit(0)).toBe(10);
    expect(clampClaimLimit(500)).toBe(20);
    expect(clampLeaseSeconds(1)).toBe(15);
    expect(clampLeaseSeconds(1000)).toBe(300);
  });
});
