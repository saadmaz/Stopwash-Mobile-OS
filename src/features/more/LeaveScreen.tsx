import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useAuth } from '@/app/auth';
import { Badge, Button, Card, Empty, ErrorNote, Field, PageHeader, Spinner } from '@/app/ui';
import { useIdempotencyKey, useKeyedMutation } from '@/features/orders/hooks';
import { api } from '@/lib/endpoints';

/** Today's date in Asia/Colombo as YYYY-MM-DD (the API's business-date format). */
export function colomboToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(now);
}

export function LeaveScreen() {
  const { session } = useAuth();
  const employeeId = session?.user.employeeId ?? '';
  const leaves = useQuery({ queryKey: ['leaves'], queryFn: api.leaves });
  const [startDate, setStart] = useState(colomboToday());
  const [endDate, setEnd] = useState(colomboToday());
  const [reason, setReason] = useState('');
  const idem = useIdempotencyKey();
  const send = useKeyedMutation(
    (b: Parameters<typeof api.requestLeave>[0], k) => api.requestLeave(b, k),
    [['leaves']],
  );

  function submit(e: FormEvent) {
    e.preventDefault();
    const body = { employeeId, startDate, endDate, reason: reason.trim() };
    send.mutate(
      { vars: body, key: idem.keyFor(body) },
      {
        onSuccess: () => {
          idem.reset();
          setReason('');
        },
      },
    );
  }

  const mine = (leaves.data?.items ?? []).filter((l) => l.employeeId === employeeId);

  return (
    <div className="flex flex-col gap-4 pb-6">
      <PageHeader title="My leave" />
      <div className="flex flex-col gap-4 px-4">
        <Card>
          <form onSubmit={submit} className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3">
              <Field
                label="From"
                type="date"
                value={startDate}
                onChange={(e) => setStart(e.target.value)}
                required
              />
              <Field
                label="To"
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => setEnd(e.target.value)}
                required
              />
            </div>
            <Field
              label="Reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              required
            />
            {send.isError && <ErrorNote error={send.error} />}
            <Button
              type="submit"
              busy={send.isPending}
              disabled={!employeeId || endDate < startDate || !reason.trim()}
            >
              Request leave
            </Button>
          </form>
        </Card>
        {leaves.isPending ? (
          <Spinner />
        ) : leaves.isError ? (
          <ErrorNote error={leaves.error} onRetry={() => void leaves.refetch()} />
        ) : mine.length === 0 ? (
          <Empty>No leave requests yet.</Empty>
        ) : (
          <ul className="flex flex-col gap-2">
            {mine.map((l) => (
              <li key={l.id}>
                <Card className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-fg">
                      {l.startDate === l.endDate ? l.startDate : `${l.startDate} → ${l.endDate}`}
                    </p>
                    <p className="text-sm text-fg-muted">{l.reason}</p>
                  </div>
                  <Badge
                    tone={
                      l.status === 'APPROVED'
                        ? 'success'
                        : l.status === 'REJECTED'
                          ? 'danger'
                          : 'neutral'
                    }
                  >
                    {l.status.toLowerCase()}
                  </Badge>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
