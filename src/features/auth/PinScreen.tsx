import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useAuth } from '@/app/auth';
import { Button, ErrorNote, Keypad, Spinner, cn } from '@/app/ui';
import { api } from '@/lib/endpoints';
import type { StaffMember } from '@/lib/types';

const PIN_MAX = 6;
const PIN_MIN = 4;

export function PinScreen() {
  const { device, signedIn, unpair } = useAuth();
  const staff = useQuery({
    queryKey: ['device-staff', device?.deviceId],
    queryFn: () => api.deviceStaff(device!),
    enabled: !!device,
  });
  const [who, setWho] = useState<StaffMember | null>(null);
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(value = pin) {
    if (!device || !who || value.length < PIN_MIN) return;
    setBusy(true);
    setError(null);
    try {
      signedIn(await api.signIn(device, who.id, value));
    } catch (err) {
      setError(err);
      setPin('');
    } finally {
      setBusy(false);
    }
  }

  if (staff.isPending) return <Spinner label="Loading staff" />;
  if (staff.isError)
    return (
      <main className="mx-auto flex max-w-md flex-col gap-4 p-6">
        <ErrorNote error={staff.error} onRetry={() => void staff.refetch()} />
        <Button variant="secondary" onClick={unpair}>
          Pair again
        </Button>
      </main>
    );

  if (!who)
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-6">
        <h1 className="font-display text-2xl font-bold text-fg">Who is signing in?</h1>
        <ul className="grid grid-cols-2 gap-3">
          {staff.data.staff.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => setWho(s)}
                className="flex w-full flex-col items-center gap-2 rounded-xl border border-border bg-surface p-4 text-fg active:bg-surface-2"
              >
                <span className="flex size-12 items-center justify-center rounded-full bg-surface-inverse font-semibold text-fg-inverse">
                  {s.initials}
                </span>
                <span className="text-center font-semibold">{s.name}</span>
                <span className="text-xs text-fg-muted">{s.jobTitle}</span>
              </button>
            </li>
          ))}
        </ul>
        {staff.data.staff.length === 0 && (
          <p className="text-fg-muted">No staff with a PIN at this location yet.</p>
        )}
      </main>
    );

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col gap-6 p-6">
      <button
        type="button"
        onClick={() => {
          setWho(null);
          setPin('');
          setError(null);
        }}
        className="self-start text-sm font-semibold text-link"
      >
        ← Not {who.name.split(' ')[0]}?
      </button>
      <div className="text-center">
        <h1 className="font-display text-2xl font-bold text-fg">{who.name}</h1>
        <p className="text-fg-muted">Enter your PIN</p>
      </div>
      <div className="flex justify-center gap-3" aria-label={`${pin.length} digits entered`}>
        {Array.from({ length: PIN_MAX }, (_, i) => (
          <span
            key={i}
            className={cn(
              'size-3 rounded-full border border-border-strong',
              i < pin.length && 'bg-fg',
            )}
          />
        ))}
      </div>
      {error !== null && <ErrorNote error={error} />}
      <Keypad
        disabled={busy}
        onKey={(d) => {
          if (pin.length >= PIN_MAX) return;
          const next = pin + d;
          setPin(next);
          if (next.length === PIN_MAX) void submit(next);
        }}
        onBack={() => setPin((p) => p.slice(0, -1))}
      />
      <Button busy={busy} disabled={pin.length < PIN_MIN} onClick={() => void submit()}>
        Sign in
      </Button>
    </main>
  );
}
