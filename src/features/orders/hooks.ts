import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { isTransient, newKey } from '@/lib/api';
import { api } from '@/lib/endpoints';
import type { OrderStatus } from '@/lib/types';

/** The queue refreshes this often while the screen is open (the API has no push channel). */
export const QUEUE_POLL_MS = 10_000;

export function useQueue(filter: OrderStatus | 'OPEN', q: string) {
  return useQuery({
    queryKey: ['queue', filter, q],
    queryFn: () => api.queue({ status: filter, q: q.trim() || undefined }),
    refetchInterval: QUEUE_POLL_MS,
    placeholderData: (prev) => prev,
  });
}

export function useConfig() {
  return useQuery({ queryKey: ['config'], queryFn: api.config, staleTime: 5 * 60_000 });
}

/**
 * Retries only transient failures. The idempotency key travels with the variables, so a retry
 * replays the same request and the API never applies it twice.
 */
const retry = (count: number, err: unknown) => count < 3 && isTransient(err);
const retryDelay = (attempt: number) => Math.min(1000 * 2 ** attempt, 8000);

export function useSetStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; status: OrderStatus; reason?: string; key: string }) =>
      api.setStatus(v.id, v.status, v.key, v.reason),
    retry,
    retryDelay,
    onSettled: (_d, _e, v) => {
      void qc.invalidateQueries({ queryKey: ['queue'] });
      void qc.invalidateQueries({ queryKey: ['order', v.id] });
    },
  });
}

/**
 * Idempotency key for a form. The same body always gets the same key (so a resubmit after a lost
 * response replays instead of charging twice); a changed body gets a new one (or the API would
 * reject it as IDEMPOTENCY_MISMATCH). Call `reset()` after success to start a fresh request.
 */
export function useIdempotencyKey() {
  const ref = useRef<{ key: string; body: string } | null>(null);
  return {
    keyFor(body: unknown): string {
      const s = JSON.stringify(body);
      if (!ref.current || ref.current.body !== s) ref.current = { key: newKey(), body: s };
      return ref.current.key;
    },
    reset() {
      ref.current = null;
    },
  };
}

export function useKeyedMutation<V, R>(
  fn: (v: V, key: string) => Promise<R>,
  invalidate: string[][],
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ vars, key }: { vars: V; key: string }) => fn(vars, key),
    retry,
    retryDelay,
    onSuccess: () => {
      for (const k of invalidate) void qc.invalidateQueries({ queryKey: k });
    },
  });
}
