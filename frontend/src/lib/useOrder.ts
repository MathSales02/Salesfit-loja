import { useCallback, useEffect, useState } from 'react';
import { api, type ApiError, type Order } from '../api/client';

const POLL_INTERVAL_MS = 3000;

/** Busca o pedido e, enquanto houver PIX pendente, consulta de novo a cada 3 segundos. */
export function useOrder(id: string) {
  const [order, setOrder] = useState<Order>();
  const [error, setError] = useState<ApiError>();

  const refresh = useCallback(async () => {
    try {
      setOrder(await api.order(id));
      setError(undefined);
    } catch (cause) {
      setError(cause as ApiError);
    }
  }, [id]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const waiting = order?.status === 'pending' && order.payment !== null;

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(refresh, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [waiting, refresh]);

  return { order, error, setOrder, refresh };
}
