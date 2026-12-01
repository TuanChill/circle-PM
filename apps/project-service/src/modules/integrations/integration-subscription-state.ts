import { EntityManager } from '@mikro-orm/core';
import { cancelDelivery } from './integration-delivery-transitions';
import { IntegrationDelivery } from '../../data-access';

/**
 * Cancels every pending delivery of the given subscriptions. Called whenever a
 * subscription stops being `active`, so a re-enabled destination does not receive a
 * backlog of stale messages. Changes are flushed by the caller's transaction.
 */
export async function cancelPendingDeliveries(
  em: EntityManager,
  subscriptionIds: string[],
  errorCode: string,
): Promise<number> {
  if (subscriptionIds.length === 0) return 0;
  const pending = await em.find(IntegrationDelivery, {
    subscriptionId: { $in: subscriptionIds },
    status: 'pending',
  });
  for (const delivery of pending) cancelDelivery(delivery, errorCode);
  return pending.length;
}
