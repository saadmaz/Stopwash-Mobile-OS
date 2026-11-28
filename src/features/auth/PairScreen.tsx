import { useState, type FormEvent } from 'react';
import { useAuth } from '@/app/auth';
import { Button, ErrorNote, Field } from '@/app/ui';
import { api } from '@/lib/endpoints';

/** One-time setup: a manager enters the device ID and secret created in STOPWASH OS. */
export function PairScreen() {
  const { pair } = useAuth();
  const [deviceId, setDeviceId] = useState('');
  const [deviceSecret, setDeviceSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const d = { deviceId: deviceId.trim(), deviceSecret: deviceSecret.trim() };
    try {
      await api.deviceStaff(d); // proves the pairing works before saving it
      pair(d);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <div>
        <p className="font-display text-sm font-bold tracking-widest text-fg-muted">STOPWASH</p>
        <h1 className="font-display text-3xl font-bold text-fg">Pair this phone</h1>
        <p className="mt-2 text-fg-muted">
          A manager registers the phone in STOPWASH OS under Settings, Devices, then enters its
          device ID and secret here. You only do this once per phone.
        </p>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field
          label="Device ID"
          value={deviceId}
          onChange={(e) => setDeviceId(e.target.value)}
          autoComplete="off"
          autoCapitalize="none"
          required
        />
        <Field
          label="Device secret"
          type="password"
          value={deviceSecret}
          onChange={(e) => setDeviceSecret(e.target.value)}
          autoComplete="off"
          minLength={16}
          required
        />
        {error !== null && <ErrorNote error={error} />}
        <Button type="submit" busy={busy}>
          Pair phone
        </Button>
      </form>
    </main>
  );
}
