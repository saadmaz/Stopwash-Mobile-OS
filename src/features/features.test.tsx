import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { makeQueryClient, AppRoutes } from '@/App';
import { AuthProvider } from '@/app/auth';
import { setDevice } from '@/lib/session';
import type { CatalogItem, Order } from '@/lib/types';
import { changePct } from './more/ManagerScreens';
import { colomboToday } from './more/LeaveScreen';
import { buildTenders } from './orders/CheckoutScreen';
import { canSubmitOrder, orderTotalCents } from './orders/NewOrderScreen';
import { receiptText, waNumber } from './orders/ReceiptScreen';

const item = (id: string, kind: CatalogItem['kind'], priceCents: number): CatalogItem => ({
  id,
  kind,
  code: id.toUpperCase(),
  name: { en: id },
  description: null,
  priceCents,
  maxQty: 5,
  icon: null,
  sort: 0,
  active: true,
});

const order = (over: Partial<Order> = {}): Order => ({
  id: 'o1',
  locationId: 'loc',
  number: 'KTB-0001',
  ticket: 7,
  plateKey: 'CAB1234',
  plateDisplay: 'CAB-1234',
  customerName: null,
  customerPhone: '0771234567',
  returning: false,
  lines: [
    {
      itemId: 'car',
      kind: 'vehicleClass',
      code: 'CAR',
      name: 'Car',
      unitPriceCents: 150000,
      qty: 1,
      totalCents: 150000,
    },
  ],
  subtotalCents: 150000,
  discountCents: 0,
  loyaltyDiscountCents: 0,
  taxCents: 0,
  totalCents: 150000,
  paidCents: 0,
  status: 'QUEUED',
  statusHistory: [],
  businessDate: '2026-11-28',
  createdAt: new Date().toISOString(),
  completedAt: null,
  cancelReason: null,
  ...over,
});

describe('order rules', () => {
  const catalog = [item('car', 'vehicleClass', 150000), item('wax', 'addon', 50000)];

  it('needs a plate and a vehicle class or product, not add-ons alone', () => {
    expect(canSubmitOrder('CAB-1', { wax: 1 }, catalog)).toBe(false);
    expect(canSubmitOrder('', { car: 1 }, catalog)).toBe(false);
    expect(canSubmitOrder('CAB-1', { car: 1, wax: 1 }, catalog)).toBe(true);
    expect(orderTotalCents({ car: 1, wax: 2 }, catalog)).toBe(250000);
  });

  it('splits tenders so they always add up to the total', () => {
    expect(buildTenders('CASH', 1000, 0)).toEqual([{ method: 'CASH', amountCents: 1000 }]);
    expect(buildTenders('SPLIT', 1000, 400)).toEqual([
      { method: 'CASH', amountCents: 400 },
      { method: 'CARD', amountCents: 600 },
    ]);
    expect(buildTenders('SPLIT', 1000, 5000)).toEqual([{ method: 'CASH', amountCents: 1000 }]);
    expect(buildTenders('CARD', 0, 0)).toEqual([]);
  });
});

describe('receipt sharing', () => {
  it('normalises Sri Lankan numbers for wa.me', () => {
    expect(waNumber('077 123 4567')).toBe('94771234567');
    expect(waNumber('+94 77 123 4567')).toBe('94771234567');
    expect(waNumber('771234567')).toBe('94771234567');
    expect(waNumber('123')).toBeNull();
  });

  it('writes a plain-text receipt', () => {
    const text = receiptText({
      order: order(),
      payments: [],
      business: { name: 'STOPWASH' },
      footer: null,
    });
    expect(text).toContain('STOPWASH receipt KTB-0001');
    expect(text).toContain('Car: LKR 1,500.00');
  });
});

describe('helpers', () => {
  it('compares with last week only when there is something to compare', () => {
    expect(changePct(150, 100)).toBe(50);
    expect(changePct(100, 0)).toBeNull();
  });

  it('uses the Colombo calendar date', () => {
    // 20:00 UTC is 01:30 the next day in Colombo.
    expect(colomboToday(new Date('2026-11-28T20:00:00.000Z'))).toBe('2026-11-29');
  });
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function renderApp() {
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <AuthProvider>
        <MemoryRouter>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe('app flow', () => {
  it('asks to pair an unpaired phone', () => {
    renderApp();
    expect(screen.getByRole('heading', { name: 'Pair this phone' })).toBeInTheDocument();
  });

  it('signs in with a PIN and moves a car through the floor flow', async () => {
    setDevice({ deviceId: 'dev-phone', deviceSecret: 'secret-secret-secret' });
    const calls: { url: string; method: string; body: unknown; key: string | undefined }[] = [];
    let current = order();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: URL, init: RequestInit) => {
        const url = new URL(input);
        const headers = init.headers as Record<string, string>;
        calls.push({
          url: url.pathname,
          method: init.method ?? 'GET',
          body: init.body ? JSON.parse(init.body as string) : null,
          key: headers['idempotency-key'],
        });
        switch (`${init.method} ${url.pathname}`) {
          case 'POST /auth/device/staff':
            return json({
              location: 'loc',
              staff: [
                {
                  id: 'emp-1',
                  name: 'Kasun Perera',
                  code: 'E1',
                  jobTitle: 'Attendant',
                  initials: 'KP',
                  role: 'cashier',
                  canOpenShift: false,
                },
              ],
            });
          case 'POST /auth/pin':
            return json({
              token: 'tok',
              expiresAt: '2999-01-01T00:00:00.000Z',
              user: {
                id: 'emp:emp-1',
                name: 'Kasun Perera',
                role: 'cashier',
                brandId: 'stopwash',
                locationIds: ['loc'],
                employeeId: 'emp-1',
                deviceId: 'dev-phone',
              },
            });
          case 'GET /me':
            return json({ user: {}, permissions: ['order.read', 'order.status', 'order.create'] });
          case 'GET /orders':
            return json({
              items: [current],
              total: 1,
              page: 1,
              pageCount: 1,
              date: '2026-11-28',
              target: { completed: 3, target: 40 },
            });
          case `POST /orders/${current.id}/status`:
            current = { ...current, status: 'IN_PROGRESS' };
            return json(current);
          default:
            return json({ error: { code: 'NOT_FOUND', message: url.pathname } }, 404);
        }
      }),
    );

    const user = userEvent.setup();
    renderApp();
    await user.click(await screen.findByRole('button', { name: /Kasun Perera/ }));
    for (const d of '4826') await user.click(screen.getByRole('button', { name: d }));
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('CAB-1234')).toBeInTheDocument();
    expect(screen.getByText('3/40 today')).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Start' }));

    await waitFor(() =>
      expect(calls.some((c) => c.url === '/orders/o1/status' && c.method === 'POST')).toBe(true),
    );
    const statusCall = calls.find((c) => c.url === '/orders/o1/status')!;
    expect(statusCall.body).toEqual({ status: 'IN_PROGRESS', reason: null });
    expect(statusCall.key).toMatch(/^[0-9a-f-]{36}$/);
    expect(calls.find((c) => c.url === '/auth/pin')!.body).toMatchObject({
      deviceId: 'dev-phone',
      employeeId: 'emp-1',
      pin: '4826',
    });
    vi.unstubAllGlobals();
  });
});
