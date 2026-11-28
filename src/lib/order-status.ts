import type { OrderStatus, StatusChange } from './types';

/** Same floor rules as STOPWASH OS: QUEUED → IN_PROGRESS → READY; COMPLETED only via checkout. */
const FLOOR: OrderStatus[] = ['QUEUED', 'IN_PROGRESS', 'READY'];

export function nextFloorStatus(from: OrderStatus): OrderStatus | null {
  const i = FLOOR.indexOf(from);
  return i >= 0 && i < FLOOR.length - 1 ? FLOOR[i + 1]! : null;
}

export function previousFloorStatus(from: OrderStatus): OrderStatus | null {
  const i = FLOOR.indexOf(from);
  return i > 0 ? FLOOR[i - 1]! : null;
}

export const isOpen = (s: OrderStatus) => s !== 'COMPLETED' && s !== 'CANCELLED';

export const STATUS_LABEL: Record<OrderStatus, string> = {
  QUEUED: 'Queued',
  IN_PROGRESS: 'In bay',
  READY: 'Ready',
  COMPLETED: 'Paid',
  CANCELLED: 'Cancelled',
};

export const ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  IN_PROGRESS: 'Start',
  READY: 'Mark ready',
};

/** Minutes since the order entered its current status. */
export function minutesInStatus(
  order: { status: OrderStatus; createdAt: string; statusHistory: StatusChange[] },
  now: Date,
): number {
  const entered =
    [...order.statusHistory].reverse().find((h) => h.status === order.status)?.at ??
    order.createdAt;
  return Math.max(0, Math.floor((now.getTime() - new Date(entered).getTime()) / 60000));
}

/** Mirrors the API's queue order: ready first, then in bay, then queued; oldest first within each. */
export function queueSort<T extends { status: OrderStatus; createdAt: string }>(
  a: T,
  b: T,
): number {
  const rank: Record<OrderStatus, number> = {
    READY: 0,
    IN_PROGRESS: 1,
    QUEUED: 2,
    COMPLETED: 3,
    CANCELLED: 4,
  };
  return rank[a.status] - rank[b.status] || a.createdAt.localeCompare(b.createdAt);
}
