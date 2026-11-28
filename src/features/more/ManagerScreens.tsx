import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Badge, Button, Card, Empty, ErrorNote, Field, PageHeader, Spinner } from '@/app/ui';
import { useIdempotencyKey, useKeyedMutation } from '@/features/orders/hooks';
import { api } from '@/lib/endpoints';
import { formatCents } from '@/lib/money';

/** Percentage change, or null when there is nothing to compare with. */
export function changePct(now: number, before: number): number | null {
  if (before === 0) return null;
  return Math.round(((now - before) / before) * 100);
}

export function DashboardScreen() {
  const d = useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard, refetchInterval: 60_000 });
  if (d.isPending) return <Spinner />;
  if (d.isError)
    return (
      <div className="p-4">
        <ErrorNote error={d.error} onRetry={() => void d.refetch()} />
      </div>
    );
  const { today, lastWeek, target, openOrders } = d.data;
  const pct = changePct(today.revenueCents, lastWeek.revenueCents);
  const progress = target.target
    ? Math.min(100, Math.round((target.completed / target.target) * 100))
    : 0;
  return (
    <div className="flex flex-col gap-4 pb-6">
      <PageHeader title="Today" />
      <div className="grid grid-cols-2 gap-3 px-4">
        <Card className="col-span-2">
          <p className="text-sm text-fg-muted">Revenue</p>
          <p className="font-display text-3xl font-bold text-fg">
            {formatCents(today.revenueCents)}
          </p>
          <p className="text-sm text-fg-muted">
            {pct === null
              ? 'No sales this time last week'
              : `${pct >= 0 ? '+' : ''}${pct}% vs same time last week`}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-fg-muted">Vehicles</p>
          <p className="text-2xl font-bold text-fg">{today.count}</p>
          <p className="text-xs text-fg-muted">Last week: {lastWeek.count}</p>
        </Card>
        <Card>
          <p className="text-sm text-fg-muted">In the queue</p>
          <p className="text-2xl font-bold text-fg">{openOrders}</p>
        </Card>
        <Card className="col-span-2">
          <p className="text-sm text-fg-muted">
            Daily target: {target.completed} of {target.target}
          </p>
          <div
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Daily target progress"
            className="mt-2 h-3 overflow-hidden rounded-full bg-surface-2"
          >
            <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
          </div>
        </Card>
      </div>
    </div>
  );
}

export function AlertsScreen() {
  const qc = useQueryClient();
  const alerts = useQuery({ queryKey: ['alerts'], queryFn: api.alerts, refetchInterval: 60_000 });
  const ack = useMutation({
    mutationFn: api.ackAlert,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['alerts'] }),
  });
  return (
    <div className="flex flex-col gap-4 pb-6">
      <PageHeader title="Alerts" />
      <div className="flex flex-col gap-3 px-4">
        {alerts.isPending ? (
          <Spinner />
        ) : alerts.isError ? (
          <ErrorNote error={alerts.error} onRetry={() => void alerts.refetch()} />
        ) : alerts.data.items.length === 0 ? (
          <Empty>No new alerts.</Empty>
        ) : (
          alerts.data.items.map((a) => (
            <Card key={a.id} className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <Badge tone={a.severity === 'info' ? 'info' : a.severity}>
                  {a.kind.replace('_', ' ')}
                </Badge>
                <span className="text-xs text-fg-muted">
                  {new Date(a.createdAt).toLocaleString('en-LK', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })}
                </span>
              </div>
              <p className="text-fg">{a.message}</p>
              <Button
                variant="secondary"
                busy={ack.isPending && ack.variables === a.id}
                onClick={() => ack.mutate(a.id)}
              >
                Got it
              </Button>
            </Card>
          ))
        )}
        {ack.isError && <ErrorNote error={ack.error} />}
      </div>
    </div>
  );
}

export function ApprovalsScreen() {
  const list = useQuery({ queryKey: ['approvals'], queryFn: api.approvals });
  const idem = useIdempotencyKey();
  const decide = useKeyedMutation(
    (v: { id: string; decision: 'APPROVED' | 'QUERIED'; note: string | null }, k) =>
      api.decideShift(v.id, v.decision, v.note, k),
    [['approvals']],
  );
  const [notes, setNotes] = useState<Record<string, string>>({});

  if (list.isPending) return <Spinner />;
  if (list.isError)
    return (
      <div className="p-4">
        <ErrorNote error={list.error} onRetry={() => void list.refetch()} />
      </div>
    );
  const pending = list.data.rows.filter((r) => r.shift.status !== 'APPROVED' && r.close);

  return (
    <div className="flex flex-col gap-4 pb-6">
      <PageHeader title="Shift approvals" />
      <div className="flex flex-col gap-3 px-4">
        {pending.length === 0 && <Empty>Nothing waiting for approval.</Empty>}
        {pending.map(({ shift, close }) => {
          const note = notes[shift.id] ?? '';
          const run = (decision: 'APPROVED' | 'QUERIED') => {
            const vars = { id: shift.id, decision, note: note.trim() || null };
            decide.mutate({ vars, key: idem.keyFor(vars) }, { onSuccess: () => idem.reset() });
          };
          return (
            <Card key={shift.id} className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-fg">
                  {shift.businessDate} · {shift.supervisorName}
                </p>
                {shift.status === 'QUERIED' && <Badge tone="warning">Queried</Badge>}
              </div>
              {close && (
                <dl className="grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <dt className="text-fg-muted">Expected</dt>
                    <dd className="text-fg">{formatCents(close.expectedCents)}</dd>
                  </div>
                  <div>
                    <dt className="text-fg-muted">Counted</dt>
                    <dd className="text-fg">{formatCents(close.countedCents)}</dd>
                  </div>
                  <div>
                    <dt className="text-fg-muted">Variance</dt>
                    <dd className={close.varianceCents < 0 ? 'text-danger' : 'text-fg'}>
                      {formatCents(close.varianceCents)}
                    </dd>
                  </div>
                </dl>
              )}
              <Field
                label="Note (needed to query)"
                value={note}
                onChange={(e) => setNotes((n) => ({ ...n, [shift.id]: e.target.value }))}
                maxLength={500}
              />
              <div className="grid grid-cols-2 gap-2">
                <Button busy={decide.isPending} onClick={() => run('APPROVED')}>
                  Approve
                </Button>
                <Button
                  variant="secondary"
                  disabled={decide.isPending || !note.trim()}
                  onClick={() => run('QUERIED')}
                >
                  Query
                </Button>
              </div>
            </Card>
          );
        })}
        {decide.isError && <ErrorNote error={decide.error} />}
      </div>
    </div>
  );
}
