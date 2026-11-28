import { useIsFetching } from '@tanstack/react-query';
import { ClipboardList, Menu, PlusCircle, Wallet } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, Outlet } from 'react-router';
import { useAuth } from './auth';
import { cn } from './ui';

function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

export function Shell() {
  const { can } = useAuth();
  const online = useOnline();
  const fetching = useIsFetching() > 0;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-bg">
      {!online && (
        <p
          role="status"
          className="bg-warning px-4 py-2 text-center text-sm font-semibold text-black"
        >
          Offline. The queue may be out of date; reconnect before taking payment.
        </p>
      )}
      <div
        aria-hidden
        className={cn(
          'h-0.5 bg-primary transition-opacity',
          fetching ? 'opacity-100' : 'opacity-0',
        )}
      />
      <main className="flex-1 pb-20">
        <Outlet />
      </main>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="mx-auto grid max-w-md grid-cols-4">
          <Tab to="/" icon={<ClipboardList aria-hidden className="size-6" />} label="Queue" end />
          {can('order.create') && (
            <Tab to="/new" icon={<PlusCircle aria-hidden className="size-6" />} label="New" />
          )}
          {can('shift.read') && (
            <Tab to="/shift" icon={<Wallet aria-hidden className="size-6" />} label="Shift" />
          )}
          <Tab to="/more" icon={<Menu aria-hidden className="size-6" />} label="More" />
        </ul>
      </nav>
    </div>
  );
}

function Tab({
  to,
  icon,
  label,
  end,
}: {
  to: string;
  icon: ReactNode;
  label: string;
  end?: boolean;
}) {
  return (
    <li>
      <NavLink
        to={to}
        end={end}
        className={({ isActive }) =>
          cn(
            'flex min-h-touch-lg flex-col items-center justify-center gap-0.5 text-xs font-semibold',
            isActive ? 'text-fg' : 'text-fg-subtle',
          )
        }
      >
        {icon}
        {label}
      </NavLink>
    </li>
  );
}
