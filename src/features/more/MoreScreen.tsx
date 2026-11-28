import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  Gauge,
  Search,
  Smartphone,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/app/auth';
import { Button, Card, PageHeader } from '@/app/ui';
import { api } from '@/lib/endpoints';

export function MoreScreen() {
  const { session, can, signOut, unpair } = useAuth();
  const alerts = useQuery({
    queryKey: ['alerts'],
    queryFn: api.alerts,
    enabled: can('alert.read'),
    refetchInterval: 60_000,
  });
  const count = alerts.data?.items.length ?? 0;

  return (
    <div className="flex flex-col gap-4 pb-6">
      <PageHeader title="More" />
      <div className="flex flex-col gap-4 px-4">
        <Card>
          <p className="font-semibold text-fg">{session?.user.name}</p>
          <p className="text-sm text-fg-muted capitalize">{session?.user.role}</p>
        </Card>
        <nav
          aria-label="More"
          className="flex flex-col divide-y divide-border rounded-xl border border-border bg-surface"
        >
          <Item to="/vehicles" icon={<Search aria-hidden className="size-5" />}>
            Vehicle history
          </Item>
          {can('analytics.read') && (
            <Item to="/dashboard" icon={<Gauge aria-hidden className="size-5" />}>
              Today at a glance
            </Item>
          )}
          {can('alert.read') && (
            <Item to="/alerts" icon={<Bell aria-hidden className="size-5" />}>
              Alerts {count > 0 && <span className="ml-1 text-danger">({count})</span>}
            </Item>
          )}
          {can('shift.approve') && (
            <Item to="/approvals" icon={<ClipboardCheck aria-hidden className="size-5" />}>
              Shift approvals
            </Item>
          )}
          {can('leave.request') && (
            <Item to="/leave" icon={<CalendarDays aria-hidden className="size-5" />}>
              My leave
            </Item>
          )}
          {can('device.manage') && (
            <Item to="/devices" icon={<Smartphone aria-hidden className="size-5" />}>
              Devices
            </Item>
          )}
        </nav>
        <Button variant="secondary" onClick={signOut}>
          Sign out
        </Button>
        {can('device.manage') && (
          <Button variant="ghost" className="text-danger" onClick={unpair}>
            Unpair this phone
          </Button>
        )}
      </div>
    </div>
  );
}

function Item({ to, icon, children }: { to: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Link to={to} className="flex min-h-touch-lg items-center gap-3 px-4 text-fg">
      <span className="text-fg-muted">{icon}</span>
      <span className="flex-1 font-medium">{children}</span>
      <ChevronRight aria-hidden className="size-4 text-fg-subtle" />
    </Link>
  );
}
