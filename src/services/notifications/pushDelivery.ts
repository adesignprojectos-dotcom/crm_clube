import * as webpush from 'web-push';
import { and, asc, db, eq, lte } from '../../db/index.ts';
import {
  notificationPreferences,
  notificationPushDeliveries,
  notificationPushSubscriptions,
  notifications,
} from '../../db/schema.ts';
import type { NotificationItem } from '../../types/crm.ts';

const MAX_PUSH_ATTEMPTS = 8;
const vapidPublicKey = process.env['WEB_PUSH_VAPID_PUBLIC_KEY']?.trim() || '';
const vapidPrivateKey = process.env['WEB_PUSH_VAPID_PRIVATE_KEY']?.trim() || '';
const vapidSubject = process.env['WEB_PUSH_VAPID_SUBJECT']?.trim() || 'mailto:admin@localhost';
const configuredAppUrl = process.env['APP_PUBLIC_URL']?.trim()
  || (process.env['NODE_ENV'] === 'production' ? '' : 'http://localhost:3000');

function getAppPublicUrl(): URL | null {
  try {
    const url = new URL(configuredAppUrl);
    if (process.env['NODE_ENV'] === 'production' && url.protocol !== 'https:') return null;
    return url;
  } catch {
    return null;
  }
}

export function getVapidPublicKey(): string | null {
  return vapidPublicKey && vapidPrivateKey && getAppPublicUrl() ? vapidPublicKey : null;
}

function configureWebPush(): boolean {
  if (!vapidPublicKey || !vapidPrivateKey || !getAppPublicUrl()) return false;
  try {
    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
    return true;
  } catch (error) {
    console.error('[notifications] VAPID configuration is invalid.', error);
    return false;
  }
}

export async function queuePushDeliveries(rows: Array<Partial<NotificationItem> & { id: string }>): Promise<void> {
  try {
    for (const notification of rows) {
      const recipientUserId = notification.recipientUserId;
      if (!recipientUserId) continue;
      const [preference] = await db.select().from(notificationPreferences)
        .where(and(eq(notificationPreferences.userId, recipientUserId), eq(notificationPreferences.category, notification.category ?? 'alerta')))
        .limit(1);
      if (!preference?.pushEnabled) continue;

      const subscriptions = await db.select().from(notificationPushSubscriptions)
        .where(eq(notificationPushSubscriptions.userId, recipientUserId));
      if (subscriptions.length === 0) continue;

      await db.insert(notificationPushDeliveries).values(subscriptions.map((subscription) => ({
        notificationId: notification.id,
        subscriptionId: subscription.id,
        status: 'pendente',
        attempts: 0,
        nextAttemptAt: new Date(),
      }))).onConflictDoNothing({
        target: [notificationPushDeliveries.notificationId, notificationPushDeliveries.subscriptionId],
      });
    }
  } catch (error) {
    // Push delivery is a side effect; the in-app notification remains authoritative.
    console.error('[notifications] Could not queue browser push delivery.', error);
  }
}

function retryDelayMs(attempt: number): number {
  return Math.min(60 * 60 * 1000, 15_000 * 2 ** Math.max(0, attempt - 1));
}

function pushStatusCode(error: unknown): number | undefined {
  if (error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number') {
    return error.statusCode;
  }
  return undefined;
}

export async function dispatchPendingPushDeliveries(batchSize = 60): Promise<void> {
  if (!configureWebPush()) return;
  const staleLockBefore = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  const [pending, staleProcessing] = await Promise.all([
    db.select().from(notificationPushDeliveries)
      .where(eq(notificationPushDeliveries.status, 'pendente'))
      .orderBy(asc(notificationPushDeliveries.nextAttemptAt))
      .limit(batchSize),
    db.select().from(notificationPushDeliveries)
      .where(and(eq(notificationPushDeliveries.status, 'processando'), lte(notificationPushDeliveries.lockedAt, staleLockBefore)))
      .orderBy(asc(notificationPushDeliveries.lockedAt))
      .limit(batchSize),
  ]);
  const deliveries = [...pending, ...staleProcessing];

  for (const delivery of deliveries) {
    if (delivery.status === 'pendente' && new Date(delivery.nextAttemptAt).getTime() > Date.now()) continue;
    const claimFilters = [
      eq(notificationPushDeliveries.id, delivery.id),
      eq(notificationPushDeliveries.status, delivery.status),
    ];
    if (delivery.status === 'processando') claimFilters.push(eq(notificationPushDeliveries.lockedAt, delivery.lockedAt));
    const [claimed] = await db.update(notificationPushDeliveries).set({
      status: 'processando',
      lockedAt: new Date(),
      updatedAt: new Date(),
    }).where(and(...claimFilters)).returning();
    if (!claimed) continue;
    try {
      const [[notification], [subscription]] = await Promise.all([
        db.select().from(notifications).where(eq(notifications.id, delivery.notificationId)).limit(1),
        db.select().from(notificationPushSubscriptions).where(eq(notificationPushSubscriptions.id, delivery.subscriptionId)).limit(1),
      ]);
      if (!notification || !subscription) {
        await db.delete(notificationPushDeliveries).where(eq(notificationPushDeliveries.id, delivery.id));
        continue;
      }
      const [preference] = await db.select().from(notificationPreferences)
        .where(and(eq(notificationPreferences.userId, notification.recipientUserId), eq(notificationPreferences.category, notification.category)))
        .limit(1);
      if (!preference?.pushEnabled) {
        await db.update(notificationPushDeliveries).set({ status: 'falhou', lockedAt: null, lastError: 'Push desactivado pelo utilizador.', updatedAt: new Date() })
          .where(eq(notificationPushDeliveries.id, delivery.id));
        continue;
      }

      const appUrl = getAppPublicUrl();
      if (!appUrl) throw new Error('Configure APP_PUBLIC_URL com HTTPS para enviar notificações push.');
      const targetUrl = new URL('/', appUrl);
      targetUrl.searchParams.set('notificationModule', notification.linkModule || 'dashboard');
      if (notification.linkRecordId) targetUrl.searchParams.set('notificationRecordId', notification.linkRecordId);
      targetUrl.searchParams.set('notificationId', notification.id);
      await webpush.sendNotification({
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.authSecret },
      }, JSON.stringify({
        title: notification.title,
        body: notification.message,
        url: targetUrl.toString(),
        icon: '/favicon.svg',
        tag: notification.dedupeKey || notification.id,
      }), { TTL: 60 * 60 * 24 });

      await db.update(notificationPushDeliveries).set({
        status: 'enviada',
        attempts: Number(delivery.attempts) + 1,
        lastError: '',
        lockedAt: null,
        updatedAt: new Date(),
      }).where(eq(notificationPushDeliveries.id, delivery.id));
    } catch (error) {
      const attempts = Number(delivery.attempts) + 1;
      const statusCode = pushStatusCode(error);
      if (statusCode === 404 || statusCode === 410) {
        await db.delete(notificationPushSubscriptions).where(eq(notificationPushSubscriptions.id, delivery.subscriptionId));
        continue;
      }
      const message = error instanceof Error ? error.message.slice(0, 500) : 'Falha desconhecida no envio push.';
      await db.update(notificationPushDeliveries).set({
        status: attempts >= MAX_PUSH_ATTEMPTS ? 'falhou' : 'pendente',
        attempts,
        nextAttemptAt: new Date(Date.now() + retryDelayMs(attempts)),
        lastError: message,
        lockedAt: null,
        updatedAt: new Date(),
      }).where(eq(notificationPushDeliveries.id, delivery.id));
      console.warn('[notifications] Push delivery will be retried.', { id: delivery.id, attempts, error: message });
    }
  }
}
