import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../api/client';

type LoadState<T> = { data?: T; error?: ApiError };

/** Carrega dados ao abrir a tela. `load` precisa ser estável (useCallback ou função fixa). */
export function useLoad<T>(load: () => Promise<T>) {
  const [state, setState] = useState<LoadState<T>>({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({});
    load().then(
      (data) => active && setState({ data }),
      (error: ApiError) => active && setState({ error }),
    );
    // Se a pessoa sair da tela antes da resposta, ela é descartada.
    return () => {
      active = false;
    };
  }, [load, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  return { ...state, retry };
}
