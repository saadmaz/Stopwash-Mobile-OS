import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useAuth } from '@/app/auth';
import { Button, Card, Empty, ErrorNote, Field, PageHeader, Spinner, cn } from '@/app/ui';
import { useConfig, useIdempotencyKey, useKeyedMutation } from '@/features/orders/hooks';
import { ApiError } from '@/lib/api';
import { api } from '@/lib/endpoints';
import { formatCents, parseAmount } from '@/lib/money';
import type { CashMovementInput } from '@/lib/types';

export function ShiftScreen() {
  const { can } = useAuth();
  const current = useQuery({ queryKey: ['shift', 'current'], queryFn: api.currentShift });
  const shiftId = current.data?.shift?.id;
  const summary = useQuery({
    queryKey: ['shift', shiftId, 'summary'],
    queryFn: () => api.shiftSummary(shiftId!),
    enabled: !!shiftId,
    refetchInterval: 30_000,
  });

  if (current.isPending) return <Spinner label="Loading shift" />;
  if (current.isError)
    return (
      <div className="p-4">
        <ErrorNote error={current.error} onRetry={() => void current.refetch()} />
      </div>
    );
  if (!current.data.shift)
    return (
      <>
        <PageHeader title="Shift" />
        <Empty>No shift is open. Shifts are opened and closed at the counter tablet.</Empty>
      </>
    );

  const s = current.data.shift;
  const r = summary.data?.reconciliation;
  return (
    <div className="flex flex-col gap-4 pb-6">
      <PageHeader title="Shift" />
      <div className="flex flex-col gap-4 px-4">
        <Card>
          <p className="text-sm text-fg-muted">
            Open since {new Date(s.openedAt).toLocaleTimeString('en-LK', { timeStyle: 'short' })} ·{' '}
            {s.supervisorName}
          </p>
          {summary.isError && <ErrorNote error={summary.error} />}
          {r && summary.data && (
            <dl className="mt-3 grid grid-cols-2 gap-3">
              <Stat label="Vehicles" value={String(summary.data.vehicleCount)} />
              <Stat label="Open orders" value={String(summary.data.openOrders)} />
              <Stat label="Cash sales" value={formatCents(r.cashSalesCents)} />
              <Stat label="Card sales" value={formatCents(r.cardSalesCents)} />
              <Stat label="Expenses" value={formatCents(r.expensesCents)} />
              <Stat label="Cash in drawer" value={formatCents(r.expectedCents)} strong />
            </dl>
          )}
        </Card>
        {can('cash.create') && <CashOutForm onDone={() => void summary.refetch()} />}
      </div>
    </div>
  );
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-fg-muted">{label}</dt>
      <dd className={cn('text-fg', strong ? 'text-lg font-bold' : 'font-semibold')}>{value}</dd>
    </div>
  );
}

function CashOutForm({ onDone }: { onDone: () => void }) {
  const config = useConfig();
  const [type, setType] = useState<'EXPENSE' | 'DEPOSIT'>('EXPENSE');
  const [categoryId, setCategoryId] = useState('');
  const [amount, setAmount] = useState('');
  const [paidTo, setPaidTo] = useState('');
  const [description, setDescription] = useState('');
  const [managerId, setManagerId] = useState('');
  const [managerPin, setManagerPin] = useState('');
  const [saved, setSaved] = useState(false);
  const idem = useIdempotencyKey();
  const save = useKeyedMutation((b: CashMovementInput, k) => api.cashMovement(b, k), [['shift']]);

  const categories = (config.data?.cashCategories ?? []).filter((c) => c.type === type && c.active);
  const cents = parseAmount(amount);
  const needsOverride = save.error instanceof ApiError && save.error.code === 'OVERRIDE_REQUIRED';

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!cents || !categoryId || !paidTo.trim()) return;
    const body: CashMovementInput = {
      type,
      categoryId,
      amountCents: cents,
      paidTo: paidTo.trim(),
      description: description.trim() || null,
      override: needsOverride ? { employeeId: managerId.trim(), pin: managerPin } : null,
    };
    save.mutate(
      { vars: body, key: idem.keyFor(body) },
      {
        onSuccess: () => {
          idem.reset();
          setAmount('');
          setPaidTo('');
          setDescription('');
          setManagerId('');
          setManagerPin('');
          setSaved(true);
          onDone();
        },
      },
    );
  }

  return (
    <Card>
      <h2 className="mb-3 font-display text-lg font-bold text-fg">Cash out</h2>
      <form onSubmit={submit} className="flex flex-col gap-3" onChange={() => setSaved(false)}>
        <div role="radiogroup" aria-label="Type" className="grid grid-cols-2 gap-2">
          {(['EXPENSE', 'DEPOSIT'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={type === t}
              onClick={() => {
                setType(t);
                setCategoryId('');
              }}
              className={cn(
                'min-h-touch rounded-lg border font-semibold',
                type === t
                  ? 'border-surface-inverse bg-surface-inverse text-fg-inverse'
                  : 'border-border text-fg',
              )}
            >
              {t === 'EXPENSE' ? 'Expense' : 'Bank deposit'}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1 text-sm font-medium text-fg">
          Category
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            required
            className="min-h-touch rounded-lg border border-input bg-surface px-3 text-base"
          >
            <option value="">Choose…</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name.en}
              </option>
            ))}
          </select>
        </label>
        <Field
          label="Amount (LKR)"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          error={amount && cents === null ? 'Enter an amount like 1500 or 1500.50' : undefined}
          required
        />
        <Field
          label={type === 'EXPENSE' ? 'Paid to' : 'Deposited by'}
          value={paidTo}
          onChange={(e) => setPaidTo(e.target.value)}
          maxLength={80}
          required
        />
        <Field
          label="Note (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={300}
        />
        {needsOverride && (
          <>
            <p className="text-sm text-fg">This amount needs a manager to approve it.</p>
            <Field
              label="Manager employee ID"
              value={managerId}
              onChange={(e) => setManagerId(e.target.value)}
            />
            <Field
              label="Manager PIN"
              type="password"
              inputMode="numeric"
              value={managerPin}
              onChange={(e) => setManagerPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </>
        )}
        {save.isError && !needsOverride && <ErrorNote error={save.error} />}
        {saved && (
          <p role="status" className="text-sm text-success">
            Saved.
          </p>
        )}
        <Button type="submit" busy={save.isPending} disabled={!cents || !categoryId}>
          Record
        </Button>
      </form>
    </Card>
  );
}
