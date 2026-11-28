/**
 * The slice of the STOPWASH OS API contract this app uses. Mirrors `packages/shared` and the route
 * handlers in saadmaz/Stopwash-OS (API 0.3.x). Keep in step with that repo when the API changes.
 */

export type Role = 'owner' | 'manager' | 'cashier' | 'accounts';
export type OrderStatus = 'QUEUED' | 'IN_PROGRESS' | 'READY' | 'COMPLETED' | 'CANCELLED';
export type PaymentMethod = 'CASH' | 'CARD' | 'BANK_TRANSFER' | 'OTHER';
export type CatalogKind = 'vehicleClass' | 'addon' | 'product';

export interface Localized {
  en: string;
  si?: string;
  ta?: string;
}

export interface User {
  id: string;
  name: string;
  role: Role;
  brandId: string;
  locationIds: string[];
  employeeId: string | null;
  deviceId: string | null;
}

export interface Me {
  user: User;
  permissions: string[];
}

export interface StaffMember {
  id: string;
  name: string;
  code: string;
  jobTitle: string;
  initials: string;
  role: Role;
  canOpenShift: boolean;
}

export interface SignInResult {
  token: string;
  expiresAt: string;
  user: User;
}

export interface OrderLine {
  itemId: string;
  kind: CatalogKind;
  code: string;
  name: string;
  unitPriceCents: number;
  qty: number;
  totalCents: number;
}

export interface StatusChange {
  status: OrderStatus;
  at: string;
  by: string;
}

export interface Order {
  id: string;
  locationId: string;
  number: string | null;
  ticket: number;
  plateKey: string;
  plateDisplay: string;
  customerName: string | null;
  customerPhone: string | null;
  returning: boolean;
  lines: OrderLine[];
  subtotalCents: number;
  discountCents: number;
  loyaltyDiscountCents: number;
  taxCents: number;
  totalCents: number;
  paidCents: number;
  status: OrderStatus;
  statusHistory: StatusChange[];
  businessDate: string;
  createdAt: string;
  completedAt: string | null;
  cancelReason: string | null;
}

export interface QueuePage {
  items: Order[];
  total: number;
  page: number;
  pageCount: number;
  date: string;
  target: { completed: number; target: number };
}

export interface CatalogItem {
  id: string;
  kind: CatalogKind;
  code: string;
  name: Localized;
  description: string | null;
  priceCents: number;
  maxQty: number;
  icon: string | null;
  sort: number;
  active: boolean;
}

export interface CashCategory {
  id: string;
  type: 'EXPENSE' | 'DEPOSIT';
  code: string;
  name: Localized;
  active: boolean;
}

export interface AppConfig {
  locationId: string;
  settings: { dailyVehicleTarget: number; business?: { name?: string; phone?: string } };
  catalog: CatalogItem[];
  cashCategories: CashCategory[];
}

export interface Quote {
  subtotalCents: number;
  loyaltyDiscountCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  discountNeedsApproval: boolean;
}

export interface Tender {
  method: PaymentMethod;
  amountCents: number;
}

export interface Payment {
  id: string;
  method: PaymentMethod;
  amountCents: number;
  createdAt: string;
}

export interface Receipt {
  order: Order;
  payments: Payment[];
  business: { name?: string; phone?: string; address?: string };
  footer: unknown;
}

export interface Shift {
  id: string;
  status: 'OPEN' | 'CLOSED' | 'APPROVED' | 'QUERIED';
  supervisorName: string;
  openedAt: string;
  businessDate: string;
  openingCents: number;
}

export interface Reconciliation {
  openingCents: number;
  cashSalesCents: number;
  cardSalesCents: number;
  otherSalesCents: number;
  totalSalesCents: number;
  expensesCents: number;
  depositsCents: number;
  expectedCents: number;
}

export interface ShiftSummary {
  shift: Shift;
  reconciliation: Reconciliation;
  vehicleCount: number;
  openOrders: number;
}

export interface CashMovementInput {
  type: 'EXPENSE' | 'DEPOSIT';
  categoryId: string;
  amountCents: number;
  paidTo: string;
  description?: string | null;
  override?: { employeeId: string; pin: string } | null;
}

export interface VehicleHistory {
  vehicle: { plateDisplay: string };
  customer: { name: string | null; phone: string | null } | null;
  orders: Order[];
}

export interface DaySummary {
  count: number;
  revenueCents: number;
}

export interface Dashboard {
  date: string;
  today: DaySummary;
  lastWeek: DaySummary;
  target: { completed: number; target: number };
  openOrders: number;
}

export interface Alert {
  id: string;
  kind: 'LOW_STOCK' | 'EQUIPMENT_FAULT' | 'VARIANCE' | 'LARGE_DISCOUNT';
  severity: 'info' | 'warning' | 'danger';
  message: string;
  createdAt: string;
}

export interface Leave {
  id: string;
  employeeId: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: string;
}
