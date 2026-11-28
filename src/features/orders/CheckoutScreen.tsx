import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Button, Card, ErrorNote, Field, PageHeader, Spinner, cn } from '@/app/ui';
import { ApiError } from '@/lib/api';
import { api } from '@/lib/endpoints';
import { formatCents, parseAmount } from '@/lib/money';
import type { PaymentMethod, Tender } from '@/lib/types';
import { useIdempotencyKey, useKeyedMutation } from './hooks';

type Mode = 'CASH' | 'CARD' | 'SPLIT';

/** Tenders for the chosen mode. Split puts the cash part first and the rest on card. */
export function buildTenders(mode: Mode, totalCents: number, cashPartCents: number): Tender[] {
  if (totalCents === 0) return [];
  if (mode !== 'SPLIT') return [{ method: mode as PaymentMethod, amountCents: totalCents }];
  const cash = Math.min(Math.max(cashPartCents, 0), totalCents);
  const tenders: Tender[] = [];
  if (cash > 0) tenders.push({ method: 'CASH', amountCents: cash });
  if (totalCents - cash > 0) tenders.push({ method: 'CARD', amountCents: totalCents - cash });
  return tenders;
}

export function CheckoutScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [mode, setMode] = useState<Mode>('CASH');
  const [discount, setDiscount] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [received, setReceived] = useState('');
  const [cashPart, setCashPart] = useState('');
  const [managerId, setManagerId] = useState('');
  const [managerPin, setManagerPin] = useState('');
  const idem = useIdempotencyKey();

  const discountCents = parseAmount(discount || '0') ?? 0;
  const quote = useQuery({
    queryKey: ['quote', id, discountCents],
    queryFn: () => api.quote(id, discountCents),
    placeholderData: (p) => p,
  });
  const pay = useKeyedMutation(
    (body: Parameters<typeof api.checkout>[1], k) => api.checkout(id, body, k),
    [['queue'], ['order', id]],
  );

  const needsOverride =
    quote.data?.discountNeedsApproval ||
    (pay.error instanceof ApiError && pay.error.code === 'OVERRIDE_REQUIRED');

  if (quote.isPending) return <Spinner label="Working out the total" />;
  if (quote.isError)
    return (
      <div className="p-4">
        <ErrorNote error={quote.error} onRetry={() => void quote.refetch()} />
      </div>
    );

  const total = quote.data.totalCents;
  const receivedCents = parseAmount(received);
  const change = mode === 'CASH' && receivedCents !== null ? receivedCents - total : null;
  const tenders = buildTenders(mode, total, parseAmount(cashPart) ?? 0);
  const discountInvalid = discount !== '' && parseAmount(discount) === null;
  const ready =
    !discountInvalid &&
    (discountCents === 0 || discountReason.trim().length > 0) &&
    (mode !== 'CASH' || receivedCents === null || receivedCents >= total) &&
    (!needsOverride || (managerId.trim() && /^\d{4,6}$/.test(managerPin)));

  function submit() {
    const vars = {
      tenders,
      discountCents,
      discountReason: discountReason.trim() || null,
      override: needsOverride ? { employeeId: managerId.trim(), pin: managerPin } : null,
    };
    pay.mutate(
      { vars, key: idem.keyFor(vars) },
      {
        onSuccess: () => {
          idem.reset();
          void qc.invalidateQueries({ queryKey: ['receipt', id] });
          navigate(`/orders/${id}/receipt`, { replace: true });
        },
      },
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-6">
      <PageHeader title="Checkout" />
      <div className="flex flex-col gap-4 px-4">
        <Card>
          <dl className="flex flex-col gap-1 text-fg">
            <Row label="Subtotal" cents={quote.data.subtotalCents} />
            {quote.data.loyaltyDiscountCents > 0 && (
              <Row label="Loyalty" cents={-quote.data.loyaltyDiscountCents} />
            )}
            {quote.data.discountCents > 0 && (
              <Row label="Discount" cents={-quote.data.discountCents} />
            )}
            {quote.data.taxCents > 0 && <Row label="Tax" cents={quote.data.taxCents} />}
            <div className="mt-2 flex justify-between border-t border-border pt-2 text-xl font-bold">
              <dt>To pay</dt>
              <dd>{formatCents(total)}</dd>
            </div>
          </dl>
        </Card>

        <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-3 gap-2">
          {(['CASH', 'CARD', 'SPLIT'] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => setMode(m)}
              className={cn(
                'min-h-touch-lg rounded-xl border font-semibold',
                mode === m
                  ? 'border-surface-inverse bg-surface-inverse text-fg-inverse'
                  : 'border-border bg-surface text-fg',
              )}
            >
              {m === 'SPLIT' ? 'Split' : m === 'CASH' ? 'Cash' : 'Card'}
            </button>
          ))}
        </div>

        {mode === 'CASH' && (
          <Field
            label="Cash received (optional)"
            inputMode="decimal"
            value={received}
            onChange={(e) => setReceived(e.target.value)}
            hint={change !== null && change >= 0 ? `Change: ${formatCents(change)}` : undefined}
            error={change !== null && change < 0 ? 'Less than the amount to pay' : undefined}
          />
        )}
        {mode === 'SPLIT' && (
          <Field
            label="Cash part"
            inputMode="decimal"
            value={cashPart}
            onChange={(e) => setCashPart(e.target.value)}
            hint={`Card: ${formatCents(total - Math.min(parseAmount(cashPart) ?? 0, total))}`}
          />
        )}

        <details className="rounded-xl border border-border bg-surface p-3">
          <summary className="cursor-pointer font-semibold text-fg">Discount</summary>
          <div className="mt-3 flex flex-col gap-3">
            <Field
              label="Discount amount"
              inputMode="decimal"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              error={discountInvalid ? 'Enter an amount like 250 or 250.50' : undefined}
            />
            <Field
              label="Reason"
              value={discountReason}
              onChange={(e) => setDiscountReason(e.target.value)}
              maxLength={200}
              required={discountCents > 0}
            />
          </div>
        </details>

        {needsOverride && (
          <Card className="flex flex-col gap-3 border-warning">
            <p className="text-sm text-fg">This discount needs a manager to approve it.</p>
            <Field
              label="Manager employee ID"
              value={managerId}
              onChange={(e) => setManagerId(e.target.value)}
              autoComplete="off"
            />
            <Field
              label="Manager PIN"
              type="password"
              inputMode="numeric"
              value={managerPin}
              onChange={(e) => setManagerPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              autoComplete="off"
            />
          </Card>
        )}

        {pay.isError && <ErrorNote error={pay.error} />}
        <Button busy={pay.isPending} disabled={!ready} onClick={submit}>
          Take {formatCents(total)}
        </Button>
      </div>
    </div>
  );
}

function Row({ label, cents }: { label: string; cents: number }) {
  return (
    <div className="flex justify-between">
      <dt className="text-fg-muted">{label}</dt>
      <dd>{formatCents(cents)}</dd>
    </div>
  );
}
