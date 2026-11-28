import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Badge, Button, Card, Empty, ErrorNote, Field, PageHeader, Spinner } from '@/app/ui';
import { ApiError } from '@/lib/api';
import { api } from '@/lib/endpoints';
import { formatCents } from '@/lib/money';
import { STATUS_LABEL } from '@/lib/order-status';

export function VehicleScreen() {
  const { plate = '' } = useParams();
  const navigate = useNavigate();
  const [input, setInput] = useState(plate);
  const history = useQuery({
    queryKey: ['vehicle', plate],
    queryFn: () => api.vehicle(plate),
    enabled: !!plate,
    retry: (n, e) => !(e instanceof ApiError && e.code === 'NOT_FOUND') && n < 2,
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (input.trim()) navigate(`/vehicles/${encodeURIComponent(input.trim())}`);
  }

  const notFound = history.error instanceof ApiError && history.error.code === 'NOT_FOUND';
  const paid = history.data?.orders.filter((o) => o.status === 'COMPLETED') ?? [];

  return (
    <div className="flex flex-col gap-4 pb-6">
      <PageHeader title="Vehicle history" />
      <form onSubmit={submit} className="flex items-end gap-2 px-4">
        <Field
          label="Plate"
          value={input}
          onChange={(e) => setInput(e.target.value.toUpperCase())}
          autoCapitalize="characters"
          className="flex-1"
        />
        <Button type="submit">Look up</Button>
      </form>
      <div className="flex flex-col gap-3 px-4">
        {!plate ? null : history.isPending ? (
          <Spinner />
        ) : notFound ? (
          <Empty>No visits for this plate yet.</Empty>
        ) : history.isError ? (
          <ErrorNote error={history.error} onRetry={() => void history.refetch()} />
        ) : (
          <>
            <Card>
              <p className="font-mono text-2xl font-bold text-fg">
                {history.data.vehicle.plateDisplay}
              </p>
              {history.data.customer?.name && (
                <p className="text-fg">{history.data.customer.name}</p>
              )}
              <p className="mt-2 text-sm text-fg-muted">
                {paid.length} paid visits ·{' '}
                {formatCents(paid.reduce((s, o) => s + o.totalCents, 0))} spent
              </p>
            </Card>
            <ul className="flex flex-col gap-2">
              {history.data.orders.map((o) => (
                <li key={o.id}>
                  <Link
                    to={`/orders/${o.id}`}
                    className="flex items-center justify-between rounded-xl border border-border bg-surface p-3"
                  >
                    <div>
                      <p className="text-sm text-fg">{o.businessDate}</p>
                      <p className="text-xs text-fg-muted">
                        {o.lines.map((l) => l.name).join(', ')}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="font-semibold text-fg">{formatCents(o.totalCents)}</span>
                      <Badge>{STATUS_LABEL[o.status]}</Badge>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
