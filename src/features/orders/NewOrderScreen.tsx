import { Minus, Plus } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button, ErrorNote, Field, PageHeader, Spinner, cn } from '@/app/ui';
import { api } from '@/lib/endpoints';
import { formatCents } from '@/lib/money';
import type { CatalogItem } from '@/lib/types';
import { useConfig, useIdempotencyKey, useKeyedMutation } from './hooks';

type Qty = Record<string, number>;

/** Plate plus at least one vehicle class or product, as the API requires. */
export function canSubmitOrder(plate: string, qty: Qty, catalog: CatalogItem[]): boolean {
  if (!plate.trim()) return false;
  return catalog.some((c) => c.kind !== 'addon' && (qty[c.id] ?? 0) > 0);
}

export function orderTotalCents(qty: Qty, catalog: CatalogItem[]): number {
  return catalog.reduce((sum, c) => sum + c.priceCents * (qty[c.id] ?? 0), 0);
}

export function NewOrderScreen() {
  const config = useConfig();
  const navigate = useNavigate();
  const [plate, setPlate] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [vehicleClass, setVehicleClass] = useState<string | null>(null);
  const [qty, setQty] = useState<Qty>({});
  // Same body → same key, so a resubmit after a lost response can never create a duplicate.
  const idem = useIdempotencyKey();
  const create = useKeyedMutation(
    (body: Parameters<typeof api.createOrder>[0], k) => api.createOrder(body, k),
    [['queue']],
  );

  const catalog = useMemo(
    () => (config.data?.catalog ?? []).filter((c) => c.active),
    [config.data],
  );
  const classes = catalog.filter((c) => c.kind === 'vehicleClass');
  const extras = catalog.filter((c) => c.kind !== 'vehicleClass');
  const allQty: Qty = vehicleClass ? { ...qty, [vehicleClass]: 1 } : qty;
  const total = orderTotalCents(allQty, catalog);

  function step(item: CatalogItem, delta: number) {
    setQty((q) => ({
      ...q,
      [item.id]: Math.min(item.maxQty, Math.max(0, (q[item.id] ?? 0) + delta)),
    }));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmitOrder(plate, allQty, catalog)) return;
    const vars = {
      plate: plate.trim(),
      customerName: name.trim() || null,
      customerPhone: phone.trim() || null,
      lines: Object.entries(allQty)
        .filter(([, n]) => n > 0)
        .map(([itemId, n]) => ({ itemId, qty: n })),
    };
    create.mutate(
      { vars, key: idem.keyFor(vars) },
      {
        onSuccess: (order) => {
          idem.reset();
          navigate(`/orders/${order.id}`, { replace: true });
        },
      },
    );
  }

  if (config.isPending) return <Spinner label="Loading prices" />;
  if (config.isError)
    return (
      <div className="p-4">
        <ErrorNote error={config.error} onRetry={() => void config.refetch()} />
      </div>
    );

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 pb-28">
      <PageHeader title="New order" />
      <div className="flex flex-col gap-4 px-4">
        <Field
          label="Plate"
          value={plate}
          onChange={(e) => setPlate(e.target.value.toUpperCase())}
          placeholder="CAB-1234"
          autoCapitalize="characters"
          autoComplete="off"
          maxLength={24}
          required
          className="[&_input]:font-mono [&_input]:text-xl [&_input]:tracking-wide"
        />

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium text-fg">Vehicle</legend>
          <div className="grid grid-cols-2 gap-2">
            {classes.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={vehicleClass === c.id}
                onClick={() => setVehicleClass((v) => (v === c.id ? null : c.id))}
                className={cn(
                  'flex min-h-touch-lg flex-col items-start justify-center rounded-xl border p-3 text-left',
                  vehicleClass === c.id
                    ? 'border-surface-inverse bg-surface-inverse text-fg-inverse'
                    : 'border-border bg-surface text-fg',
                )}
              >
                <span className="font-semibold">{c.name.en}</span>
                <span className="text-sm opacity-80">{formatCents(c.priceCents)}</span>
              </button>
            ))}
          </div>
        </fieldset>

        {extras.length > 0 && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium text-fg">Add-ons and products</legend>
            <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-surface">
              {extras.map((c) => {
                const n = qty[c.id] ?? 0;
                return (
                  <li key={c.id} className="flex items-center justify-between gap-3 p-3">
                    <div className="min-w-0">
                      <p className="font-medium text-fg">{c.name.en}</p>
                      <p className="text-sm text-fg-muted">{formatCents(c.priceCents)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={`Remove ${c.name.en}`}
                        disabled={n === 0}
                        onClick={() => step(c, -1)}
                        className="flex size-touch items-center justify-center rounded-lg bg-surface-2 disabled:opacity-40"
                      >
                        <Minus aria-hidden className="size-4" />
                      </button>
                      <span className="w-6 text-center font-semibold" aria-live="polite">
                        {n}
                      </span>
                      <button
                        type="button"
                        aria-label={`Add ${c.name.en}`}
                        disabled={n >= c.maxQty}
                        onClick={() => step(c, 1)}
                        className="flex size-touch items-center justify-center rounded-lg bg-surface-2 disabled:opacity-40"
                      >
                        <Plus aria-hidden className="size-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        )}

        <Field
          label="Customer name (optional)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
          autoComplete="off"
        />
        <Field
          label="Phone (optional)"
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          maxLength={20}
          autoComplete="off"
        />
        {create.isError && <ErrorNote error={create.error} />}
      </div>

      <div className="fixed inset-x-0 bottom-16 border-t border-border bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3">
          <span className="text-lg font-bold text-fg">{formatCents(total)}</span>
          <Button
            type="submit"
            busy={create.isPending}
            disabled={!canSubmitOrder(plate, allQty, catalog)}
          >
            Add to queue
          </Button>
        </div>
      </div>
    </form>
  );
}
