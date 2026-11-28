import { describe, expect, it, vi } from 'vitest';
import { ApiError, errorMessage, isTransient, request } from './api';
import { formatCents, parseAmount } from './money';
import { minutesInStatus, nextFloorStatus, previousFloorStatus, queueSort } from './order-status';
import { getSession, setSession } from './session';

describe('money', () => {
  it('formats integer cents as LKR', () => {
    expect(formatCents(125050)).toBe('LKR 1,250.50');
    expect(formatCents(-500)).toBe('−LKR 5.00');
  });

  it('parses typed amounts into cents without float error', () => {
    expect(parseAmount('1,250')).toBe(125000);
    expect(parseAmount('0.1')).toBe(10);
    expect(parseAmount('19.99')).toBe(1999);
    expect(parseAmount('12.345')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('')).toBeNull();
  });
});

describe('order status', () => {
  it('walks the floor flow and never reaches COMPLETED', () => {
    expect(nextFloorStatus('QUEUED')).toBe('IN_PROGRESS');
    expect(nextFloorStatus('IN_PROGRESS')).toBe('READY');
    expect(nextFloorStatus('READY')).toBeNull();
    expect(previousFloorStatus('READY')).toBe('IN_PROGRESS');
    expect(previousFloorStatus('QUEUED')).toBeNull();
    expect(nextFloorStatus('COMPLETED')).toBeNull();
  });

  it('counts minutes since the current status started', () => {
    const order = {
      status: 'IN_PROGRESS' as const,
      createdAt: '2026-11-28T08:00:00.000Z',
      statusHistory: [
        { status: 'QUEUED' as const, at: '2026-11-28T08:00:00.000Z', by: 'a' },
        { status: 'IN_PROGRESS' as const, at: '2026-11-28T08:10:00.000Z', by: 'a' },
      ],
    };
    expect(minutesInStatus(order, new Date('2026-11-28T08:25:30.000Z'))).toBe(15);
  });

  it('sorts ready first, then oldest first', () => {
    const rows = [
      { status: 'QUEUED' as const, createdAt: '2' },
      { status: 'READY' as const, createdAt: '3' },
      { status: 'QUEUED' as const, createdAt: '1' },
    ].sort(queueSort);
    expect(rows.map((r) => r.createdAt)).toEqual(['3', '1', '2']);
  });
});

describe('session', () => {
  it('drops an expired session', () => {
    setSession({
      token: 't',
      expiresAt: '2026-01-01T00:00:00.000Z',
      user: {
        id: 'u',
        name: 'A',
        role: 'cashier',
        brandId: 'b',
        locationIds: [],
        employeeId: 'e',
        deviceId: 'd',
      },
    });
    expect(getSession(new Date('2025-12-31T00:00:00.000Z'))?.token).toBe('t');
    expect(getSession(new Date('2026-01-02T00:00:00.000Z'))).toBeNull();
  });
});

describe('api client', () => {
  it('sends the bearer token and idempotency key, and maps API errors', async () => {
    setSession({
      token: 'tok',
      expiresAt: '2999-01-01T00:00:00.000Z',
      user: {
        id: 'u',
        name: 'A',
        role: 'cashier',
        brandId: 'b',
        locationIds: [],
        employeeId: 'e',
        deviceId: 'd',
      },
    });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { code: 'SHIFT_NOT_OPEN', message: 'no shift' } }), {
        status: 409,
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const err = await request('/orders', { body: { a: 1 }, idempotencyKey: 'k-1' }).catch(
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('SHIFT_NOT_OPEN');
    expect(errorMessage(err)).toMatch(/No shift is open/);
    const [, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(headers.authorization).toBe('Bearer tok');
    expect(headers['idempotency-key']).toBe('k-1');
    expect(init.method).toBe('POST');
    vi.unstubAllGlobals();
  });

  it('treats network failures as transient and clears the session on 401', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('failed')));
    const offline = await request('/me').catch((e: unknown) => e);
    expect(isTransient(offline)).toBe(true);

    setSession({
      token: 'tok',
      expiresAt: '2999-01-01T00:00:00.000Z',
      user: {
        id: 'u',
        name: 'A',
        role: 'cashier',
        brandId: 'b',
        locationIds: [],
        employeeId: 'e',
        deviceId: 'd',
      },
    });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { code: 'UNAUTHENTICATED', message: 'x' } }), {
          status: 401,
        }),
      ),
    );
    const err = await request('/me').catch((e: unknown) => e);
    expect(isTransient(err)).toBe(false);
    expect(getSession()).toBeNull();
    vi.unstubAllGlobals();
  });
});
