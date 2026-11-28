import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useAuth } from '@/app/auth';
import { Badge, Button, Card, ErrorNote, Field, PageHeader, Spinner } from '@/app/ui';
import { api, type Device } from '@/lib/endpoints';

const KIND_LABEL: Record<Device['kind'], string> = {
  floor: 'Phone',
  counter: 'Counter tablet',
  board: 'TV board',
  display: 'Customer display',
};

/** Owners and managers register phones and tablets here; the secret is shown exactly once. */
export function DevicesScreen() {
  const qc = useQueryClient();
  const { session } = useAuth();
  const devices = useQuery({ queryKey: ['devices'], queryFn: api.devices });
  const [name, setName] = useState('');
  const [kind, setKind] = useState<Device['kind']>('floor');
  const [created, setCreated] = useState<{ id: string; secret: string } | null>(null);
  const register = useMutation({
    mutationFn: api.registerDevice,
    onSuccess: (r) => {
      setCreated({ id: r.device.id, secret: r.deviceSecret });
      setName('');
      void qc.invalidateQueries({ queryKey: ['devices'] });
    },
  });
  const revoke = useMutation({
    mutationFn: api.revokeDevice,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['devices'] }),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (name.trim()) register.mutate({ name: name.trim(), kind });
  }

  return (
    <div className="flex flex-col gap-4 pb-6">
      <PageHeader title="Devices" />
      <div className="flex flex-col gap-4 px-4">
        <Card>
          <form onSubmit={submit} className="flex flex-col gap-3">
            <Field
              label="Device name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Floor phone 2"
              maxLength={60}
              required
            />
            <label className="flex flex-col gap-1 text-sm font-medium text-fg">
              Type
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as Device['kind'])}
                className="min-h-touch rounded-lg border border-input bg-surface px-3 text-base"
              >
                {Object.entries(KIND_LABEL).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {register.isError && <ErrorNote error={register.error} />}
            <Button type="submit" busy={register.isPending}>
              Register device
            </Button>
          </form>
        </Card>

        {created && (
          <Card className="flex flex-col gap-2 border-warning">
            <p className="font-semibold text-fg">Enter these on the new device now.</p>
            <p className="text-sm text-fg-muted">The secret is shown only once.</p>
            <dl className="flex flex-col gap-1 font-mono text-sm break-all text-fg">
              <dt className="font-sans text-fg-muted">Device ID</dt>
              <dd>{created.id}</dd>
              <dt className="font-sans text-fg-muted">Device secret</dt>
              <dd>{created.secret}</dd>
            </dl>
            <Button variant="secondary" onClick={() => setCreated(null)}>
              Done
            </Button>
          </Card>
        )}

        {devices.isPending ? (
          <Spinner />
        ) : devices.isError ? (
          <ErrorNote error={devices.error} onRetry={() => void devices.refetch()} />
        ) : (
          <ul className="flex flex-col gap-2">
            {devices.data.items.map((d) => (
              <li key={d.id}>
                <Card className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-fg">{d.name}</p>
                    <p className="text-xs text-fg-muted">
                      {KIND_LABEL[d.kind]} ·{' '}
                      {d.lastSeenAt
                        ? `last used ${new Date(d.lastSeenAt).toLocaleDateString('en-LK')}`
                        : 'never used'}
                    </p>
                  </div>
                  {!d.active ? (
                    <Badge tone="danger">Revoked</Badge>
                  ) : d.id === session?.user.deviceId ? (
                    <Badge tone="info">This phone</Badge>
                  ) : (
                    <Button
                      variant="ghost"
                      className="text-danger"
                      busy={revoke.isPending && revoke.variables === d.id}
                      onClick={() => revoke.mutate(d.id)}
                    >
                      Revoke
                    </Button>
                  )}
                </Card>
              </li>
            ))}
          </ul>
        )}
        {revoke.isError && <ErrorNote error={revoke.error} />}
      </div>
    </div>
  );
}
