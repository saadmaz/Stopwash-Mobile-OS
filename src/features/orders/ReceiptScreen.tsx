import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { Card, ErrorNote, PageHeader, Spinner } from '@/app/ui';
import { api } from '@/lib/endpoints';
import { formatCents } from '@/lib/money';
import type { Receipt } from '@/lib/types';

/** Sri Lankan numbers to the international form wa.me expects (0771234567 → 94771234567). */
export function waNumber(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 9) return null;
  if (digits.startsWith('94')) return digits;
  if (digits.startsWith('0')) return `94${digits.slice(1)}`;
  return digits.length === 9 ? `94${digits}` : digits;
}

export function receiptText(r: Receipt): string {
  const o = r.order;
  const lines = o.lines.map(
    (l) => `${l.name}${l.qty > 1 ? ` x${l.qty}` : ''}: ${formatCents(l.totalCents)}`,
  );
  return [
    `${r.business.name ?? 'STOPWASH'} receipt ${o.number ?? ''}`.trim(),
    `Vehicle ${o.plateDisplay}`,
    ...lines,
    `Total paid: ${formatCents(o.totalCents)}`,
    'Thank you!',
  ].join('\n');
}

export function ReceiptScreen() {
  const { id = '' } = useParams();
  const receipt = useQuery({ queryKey: ['receipt', id], queryFn: () => api.receipt(id) });

  if (receipt.isPending) return <Spinner label="Loading receipt" />;
  if (receipt.isError)
    return (
      <div className="p-4">
        <ErrorNote error={receipt.error} onRetry={() => void receipt.refetch()} />
      </div>
    );

  const r = receipt.data;
  const wa = r.order.customerPhone ? waNumber(r.order.customerPhone) : null;
  const text = encodeURIComponent(receiptText(r));

  return (
    <div className="flex flex-col gap-4 pb-6">
      <PageHeader title="Paid" />
      <div className="flex flex-col gap-4 px-4">
        <Card>
          <p className="text-sm text-fg-muted">Receipt {r.order.number}</p>
          <p className="font-mono text-xl font-bold text-fg">{r.order.plateDisplay}</p>
          <ul className="mt-3 flex flex-col gap-1">
            {r.payments.map((p) => (
              <li key={p.id} className="flex justify-between text-fg">
                <span>
                  {p.method === 'CASH' ? 'Cash' : p.method === 'CARD' ? 'Card' : p.method}
                </span>
                <span>{formatCents(p.amountCents)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex justify-between border-t border-border pt-3 text-lg font-bold text-fg">
            <span>Total</span>
            <span>{formatCents(r.order.totalCents)}</span>
          </p>
        </Card>
        <a
          href={wa ? `https://wa.me/${wa}?text=${text}` : `https://wa.me/?text=${text}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-touch items-center justify-center rounded-lg bg-success px-4 font-semibold text-white"
        >
          Send on WhatsApp
        </a>
        <Link
          to="/"
          className="inline-flex min-h-touch items-center justify-center rounded-lg border border-border-strong px-4 font-semibold text-fg"
        >
          Back to queue
        </Link>
      </div>
    </div>
  );
}
