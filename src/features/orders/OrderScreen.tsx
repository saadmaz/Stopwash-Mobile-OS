import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '@/app/auth';
import { Badge, Button, Card, ErrorNote, Field, PageHeader, Spinner } from '@/app/ui';
import { newKey } from '@/lib/api';
import { api } from '@/lib/endpoints';
import { formatCents } from '@/lib/money';
import {
  ACTION_LABEL,
  STATUS_LABEL,
  isOpen,
  nextFloorStatus,
  previousFloorStatus,
} from '@/lib/order-status';
import { useSetStatus } from './hooks';

export function OrderScreen() {
  const { id = '' } = useParams();
  const { can } = useAuth();
  const order = useQuery({ queryKey: ['order', id], queryFn: () => api.order(id) });
  const setStatus = useSetStatus();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');

  if (order.isPending) return <Spinner label="Loading order" />;
  if (order.isError)
    return (
      <div className="p-4">
        <ErrorNote error={order.error} onRetry={() => void order.refetch()} />
      </div>
    );

  const o = order.data;
  const next = nextFloorStatus(o.status);
  const back = previousFloorStatus(o.status);

  return (
    <div className="flex flex-col gap-4 pb-6">
      <PageHeader title={`#${o.ticket} · ${o.plateDisplay}`} />
      <div className="flex flex-col gap-4 px-4">
        <div className="flex flex-wrap gap-2">
          <Badge tone={o.status === 'CANCELLED' ? 'danger' : 'info'}>
            {STATUS_LABEL[o.status]}
          </Badge>
          {o.returning && <Badge tone="success">Returning customer</Badge>}
          {o.number && <Badge>Receipt {o.number}</Badge>}
        </div>

        <Card>
          <ul className="flex flex-col gap-2">
            {o.lines.map((l) => (
              <li key={`${l.itemId}-${l.code}`} className="flex justify-between gap-3">
                <span className="text-fg">
                  {l.name}
                  {l.qty > 1 && <span className="text-fg-muted"> × {l.qty}</span>}
                </span>
                <span className="text-fg">{formatCents(l.totalCents)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex justify-between border-t border-border pt-3 font-bold text-fg">
            <span>Total</span>
            <span>{formatCents(o.totalCents)}</span>
          </div>
        </Card>

        {(o.customerName || o.customerPhone) && (
          <Card>
            <p className="font-medium text-fg">{o.customerName ?? 'Customer'}</p>
            {o.customerPhone && (
              <a href={`tel:${o.customerPhone}`} className="text-link">
                {o.customerPhone}
              </a>
            )}
          </Card>
        )}

        {setStatus.isError && <ErrorNote error={setStatus.error} />}

        <div className="flex flex-col gap-2">
          {next && can('order.status') && (
            <Button
              busy={setStatus.isPending}
              onClick={() => setStatus.mutate({ id: o.id, status: next, key: newKey() })}
            >
              {ACTION_LABEL[next]}
            </Button>
          )}
          {isOpen(o.status) && can('order.checkout') && (
            <Link
              to={`/orders/${o.id}/checkout`}
              className="inline-flex min-h-touch items-center justify-center rounded-lg bg-primary px-4 font-semibold text-primary-fg"
            >
              Checkout
            </Link>
          )}
          {o.status === 'COMPLETED' && (
            <Link
              to={`/orders/${o.id}/receipt`}
              className="inline-flex min-h-touch items-center justify-center rounded-lg border border-border-strong px-4 font-semibold text-fg"
            >
              Receipt
            </Link>
          )}
          {back && can('order.status') && (
            <Button
              variant="ghost"
              disabled={setStatus.isPending}
              onClick={() => setStatus.mutate({ id: o.id, status: back, key: newKey() })}
            >
              Undo: back to {STATUS_LABEL[back]}
            </Button>
          )}
          {isOpen(o.status) && can('order.cancel') && !cancelling && (
            <Button variant="ghost" className="text-danger" onClick={() => setCancelling(true)}>
              Cancel order
            </Button>
          )}
          {cancelling && (
            <form
              className="flex flex-col gap-2 rounded-xl border border-danger p-3"
              onSubmit={(e) => {
                e.preventDefault();
                const r = reason.trim();
                if (r)
                  setStatus.mutate(
                    { id: o.id, status: 'CANCELLED', reason: r, key: newKey() },
                    { onSuccess: () => setCancelling(false) },
                  );
              }}
            >
              <Field
                label="Why is this order cancelled?"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={200}
                required
              />
              <div className="flex gap-2">
                <Button type="submit" variant="danger" busy={setStatus.isPending}>
                  Cancel order
                </Button>
                <Button variant="ghost" onClick={() => setCancelling(false)}>
                  Keep it
                </Button>
              </div>
            </form>
          )}
          <Link
            to={`/vehicles/${encodeURIComponent(o.plateDisplay)}`}
            className="py-2 text-center text-sm font-semibold text-link"
          >
            Vehicle history
          </Link>
        </div>
      </div>
    </div>
  );
}
