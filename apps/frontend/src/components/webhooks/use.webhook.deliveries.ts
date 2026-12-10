'use client';

import { useCallback } from 'react';
import useSWR from 'swr';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';

export type WebhookDelivery = {
  id: string;
  event: string;
  statusCode: number | null;
  ok: boolean;
  error: string | null;
  durationMs: number | null;
  createdAt: string;
};

export const useWebhookDeliveries = (id?: string) => {
  const fetch = useFetch();
  const load = useCallback(async () => {
    const response = await fetch(`/webhooks/${id}/deliveries`);
    return response.json();
  }, [id]);

  return useSWR<WebhookDelivery[]>(
    id ? `webhook-deliveries-${id}` : null,
    load
  );
};
