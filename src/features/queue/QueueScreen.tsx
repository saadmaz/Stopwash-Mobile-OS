import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/app/auth';
import { Badge, Button, Empty, ErrorNote, PageHeader, Spinner, cn } from '@/app/ui';
import { useQueue, useSetStatus } from '@/features/orders/hooks';
import { errorMessage, newKey } from '@/lib/api';
import { formatCents } from '@/lib/money';
import {
  ACTION_LABEL,
  STATUS_LABEL,
  minutesInStatus,
  nextFloorStatus,
  queueSort,
} from '@/lib/order-status';
import type { Order, OrderStatus } from '@/lib/types';

const FILTERS: { value: OrderStatus | 'OPEN'; label: string }[] = [
  { value: 'OPEN', label: 'All open' },
  { value: 'QUEUED', label: 'Queued' },
  { value: 'IN_PROGRESS', label: 'In bay' },
  { value: 'READY', label: 'Ready' },
];

const TONE: Record<OrderStatus, 'neutral' | 'info' | 'success' | 'warning' | 'danger'> = {
  QUEUED: 'neutral',
  IN_PROGRESS: 'info',
  READY: 'success',
  COMPLETED: 'success',
  CANCELLED: 'danger',
};

function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function QueueScreen() {
  const [filter, setFilter] = useState<OrderStatus | 'OPEN'>('OPEN');
  const [q, setQ] = useState('');
  const queue = useQueue(filter, q);
  const now = useNow();

  return (
    <div className="flex flex-col">
      <PageHeader
        title="Queue"
        action={
          queue.data && (
            <span className="text-sm text-fg-muted">
              {queue.data.target.completed}/{queue.data.target.target} today
            </span>
          )
        }
      />
      <div className="sticky top-0 z-10 flex flex-col gap-2 bg-bg px-4 pb-2">
        <label className="relative">
          <span className="sr-only">Search plate, ticket or phone</span>
          <Search aria-hidden className="absolute top-3 left-3 size-5 text-fg-subtle" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Plate, #ticket or phone"
            className="min-h-touch w-full rounded-lg border border-input bg-surface pr-3 pl-10 text-base text-fg focus:outline-none focus-visible:shadow-focus"
          />
        </label>
        <div role="tablist" aria-label="Filter by status" className="flex gap-2 overflow-x-auto">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              role="tab"
              aria-selected={filter === f.value}
              onClick={() => setFilter(f.value)}
              className={cn(
                'min-h-touch shrink-0 rounded-full px-4 text-sm font-semibold',
                filter === f.value
                  ? 'bg-surface-inverse text-fg-inverse'
                  : 'border border-border bg-surface text-fg',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {queue.isPending ? (
        <Spinner label="Loading queue" />
      ) : queue.isError ? (
        <div className="p-4">
          <ErrorNote error={queue.error} onRetry={() => void queue.refetch()} />
        </div>
      ) : queue.data.items.length === 0 ? (
        <Empty>{q ? 'No vehicles match.' : 'No vehicles waiting. Nice.'}</Empty>
      ) : (
        <ul className="flex flex-col gap-3 px-4 pb-4">
          {[...queue.data.items].sort(queueSort).map((o) => (
            <li key={o.id}>
              <OrderCard order={o} now={now} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function OrderCard({ order, now }: { order: Order; now: Date }) {
  const { can } = useAuth();
  const setStatus = useSetStatus();
  const next = nextFloorStatus(order.status);
  const mins = minutesInStatus(order, now);
  const vehicleClass = order.lines.find((l) => l.kind === 'vehicleClass')?.name;

  return (
    <article className="rounded-xl border border-border bg-surface p-4 shadow-xs">
      <Link to={`/orders/${order.id}`} className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-fg-muted">#{order.ticket}</p>
          <h2 className="font-mono text-xl font-bold tracking-wide text-fg">
            {order.plateDisplay}
          </h2>
          <p className="truncate text-sm text-fg-muted">
            {[vehicleClass, order.customerName].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Badge tone={TONE[order.status]}>{STATUS_LABEL[order.status]}</Badge>
          <span className={cn('text-xs', mins >= 30 ? 'text-danger' : 'text-fg-muted')}>
            {mins} min
          </span>
          {order.returning && <Badge tone="info">Returning</Badge>}
        </div>
      </Link>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="font-semibold text-fg">{formatCents(order.totalCents)}</span>
        {next && can('order.status') && (
          <Button
            busy={setStatus.isPending}
            onClick={() => setStatus.mutate({ id: order.id, status: next, key: newKey() })}
          >
            {ACTION_LABEL[next]}
          </Button>
        )}
        {order.status === 'READY' && can('order.checkout') && (
          <Link
            to={`/orders/${order.id}/checkout`}
            className="inline-flex min-h-touch items-center rounded-lg bg-primary px-4 font-semibold text-primary-fg"
          >
            Checkout
          </Link>
        )}
      </div>
      {setStatus.isError && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {errorMessage(setStatus.error)}
        </p>
      )}
    </article>
  );
}
