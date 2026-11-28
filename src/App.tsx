import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { AuthProvider, useAuth } from '@/app/auth';
import { Shell } from '@/app/Shell';
import { PairScreen } from '@/features/auth/PairScreen';
import { PinScreen } from '@/features/auth/PinScreen';
import { AlertsScreen, ApprovalsScreen, DashboardScreen } from '@/features/more/ManagerScreens';
import { DevicesScreen } from '@/features/more/DevicesScreen';
import { LeaveScreen } from '@/features/more/LeaveScreen';
import { MoreScreen } from '@/features/more/MoreScreen';
import { CheckoutScreen } from '@/features/orders/CheckoutScreen';
import { NewOrderScreen } from '@/features/orders/NewOrderScreen';
import { OrderScreen } from '@/features/orders/OrderScreen';
import { ReceiptScreen } from '@/features/orders/ReceiptScreen';
import { VehicleScreen } from '@/features/orders/VehicleScreen';
import { QueueScreen } from '@/features/queue/QueueScreen';
import { ShiftScreen } from '@/features/shift/ShiftScreen';
import { isTransient } from '@/lib/api';

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: (count, err) => count < 2 && isTransient(err),
        refetchOnWindowFocus: true,
        staleTime: 5_000,
      },
    },
  });
}

function Gate({ permission, children }: { permission: string; children: React.ReactElement }) {
  const { can, permissions } = useAuth();
  if (permissions.length === 0) return children; // permissions still loading; the API guards anyway
  return can(permission) ? children : <Navigate to="/" replace />;
}

export function AppRoutes() {
  const { device, session } = useAuth();
  if (!device) return <PairScreen />;
  if (!session) return <PinScreen />;
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<QueueScreen />} />
        <Route
          path="new"
          element={
            <Gate permission="order.create">
              <NewOrderScreen />
            </Gate>
          }
        />
        <Route path="orders/:id" element={<OrderScreen />} />
        <Route
          path="orders/:id/checkout"
          element={
            <Gate permission="order.checkout">
              <CheckoutScreen />
            </Gate>
          }
        />
        <Route path="orders/:id/receipt" element={<ReceiptScreen />} />
        <Route path="vehicles" element={<VehicleScreen />} />
        <Route path="vehicles/:plate" element={<VehicleScreen />} />
        <Route
          path="shift"
          element={
            <Gate permission="shift.read">
              <ShiftScreen />
            </Gate>
          }
        />
        <Route path="more" element={<MoreScreen />} />
        <Route
          path="dashboard"
          element={
            <Gate permission="analytics.read">
              <DashboardScreen />
            </Gate>
          }
        />
        <Route
          path="alerts"
          element={
            <Gate permission="alert.read">
              <AlertsScreen />
            </Gate>
          }
        />
        <Route
          path="approvals"
          element={
            <Gate permission="shift.approve">
              <ApprovalsScreen />
            </Gate>
          }
        />
        <Route
          path="leave"
          element={
            <Gate permission="leave.request">
              <LeaveScreen />
            </Gate>
          }
        />
        <Route
          path="devices"
          element={
            <Gate permission="device.manage">
              <DevicesScreen />
            </Gate>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export function App() {
  const [client] = useState(makeQueryClient);
  return (
    <QueryClientProvider client={client}>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
