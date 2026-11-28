import { request } from './api';
import type { DevicePairing } from './session';
import type {
  Alert,
  AppConfig,
  CashMovementInput,
  Dashboard,
  Leave,
  Me,
  Order,
  OrderStatus,
  QueuePage,
  Quote,
  Receipt,
  Shift,
  ShiftSummary,
  SignInResult,
  StaffMember,
  Tender,
  VehicleHistory,
} from './types';

export interface Device {
  id: string;
  name: string;
  kind: 'counter' | 'floor' | 'board' | 'display';
  active: boolean;
  createdAt: string;
  lastSeenAt: string | null;
}

export interface ApprovalRow {
  shift: Shift & { closedAt: string | null };
  close: { expectedCents: number; countedCents: number; varianceCents: number } | null;
  approvals: { decision: 'APPROVED' | 'QUERIED'; note: string | null }[];
}

/** Typed calls to the STOPWASH OS API. Writes take an idempotency key from the caller. */
export const api = {
  deviceStaff: (d: DevicePairing) =>
    request<{ location: string; staff: StaffMember[] }>('/auth/device/staff', {
      body: d,
      auth: false,
    }),
  signIn: (d: DevicePairing, employeeId: string, pin: string) =>
    request<SignInResult>('/auth/pin', { body: { ...d, employeeId, pin }, auth: false }),
  me: () => request<Me>('/me'),
  config: () => request<AppConfig>('/config'),

  queue: (q: { status?: OrderStatus | 'OPEN'; q?: string; date?: string }) =>
    request<QueuePage>('/orders', { query: { ...q, pageSize: 100 } }),
  order: (id: string) => request<Order>(`/orders/${encodeURIComponent(id)}`),
  createOrder: (
    body: {
      plate: string;
      customerName?: string | null;
      customerPhone?: string | null;
      lines: { itemId: string; qty: number }[];
    },
    key: string,
  ) => request<Order>('/orders', { body, idempotencyKey: key }),
  setStatus: (id: string, status: OrderStatus, key: string, reason?: string) =>
    request<Order>(`/orders/${encodeURIComponent(id)}/status`, {
      body: { status, reason: reason ?? null },
      idempotencyKey: key,
    }),
  quote: (id: string, discountCents = 0) =>
    request<Quote>(`/orders/${encodeURIComponent(id)}/quote`, { query: { discountCents } }),
  checkout: (
    id: string,
    body: {
      tenders: Tender[];
      discountCents?: number;
      discountReason?: string | null;
      override?: { employeeId: string; pin: string } | null;
    },
    key: string,
  ) =>
    request<unknown>(`/orders/${encodeURIComponent(id)}/checkout`, { body, idempotencyKey: key }),
  receipt: (id: string) => request<Receipt>(`/orders/${encodeURIComponent(id)}/receipt`),
  vehicle: (plate: string) => request<VehicleHistory>(`/vehicles/${encodeURIComponent(plate)}`),

  currentShift: () => request<{ shift: Shift | null }>('/shifts/current'),
  shiftSummary: (id: string) => request<ShiftSummary>(`/shifts/${encodeURIComponent(id)}/summary`),
  cashMovement: (body: CashMovementInput, key: string) =>
    request<unknown>('/cash-movements', { body, idempotencyKey: key }),

  dashboard: () => request<Dashboard>('/dashboard'),
  alerts: () => request<{ items: Alert[] }>('/alerts'),
  ackAlert: (id: string) =>
    request<{ ok: true }>(`/alerts/${encodeURIComponent(id)}/ack`, { method: 'POST' }),
  approvals: () =>
    request<{ rows: ApprovalRow[]; kpis: { pendingCount: number; varianceCents: number } }>(
      '/approvals',
    ),
  decideShift: (id: string, decision: 'APPROVED' | 'QUERIED', note: string | null, key: string) =>
    request<unknown>(`/shifts/${encodeURIComponent(id)}/decision`, {
      body: { decision, note },
      idempotencyKey: key,
    }),

  devices: () => request<{ items: Device[] }>('/devices'),
  registerDevice: (body: { name: string; kind: Device['kind'] }) =>
    request<{ device: Device; deviceSecret: string }>('/devices', { body }),
  revokeDevice: (id: string) =>
    request<{ device: Device }>(`/devices/${encodeURIComponent(id)}/revoke`, { method: 'POST' }),

  leaves: () => request<{ items: Leave[] }>('/leaves'),
  requestLeave: (
    body: { employeeId: string; startDate: string; endDate: string; reason: string },
    key: string,
  ) => request<Leave>('/leaves', { body, idempotencyKey: key }),
};
