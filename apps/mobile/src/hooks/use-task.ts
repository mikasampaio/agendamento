import { useRef, useState } from 'react';

/** Executa uma ação assíncrona única por vez, expondo estado de ocupação e mensagem de erro. */
export function useTask() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function run(action: () => Promise<void>) {
    if (running.current) return;

    running.current = true;
    setBusy(true);
    setMessage('');

    try {
      await action();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível concluir.');
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return { busy, message, setMessage, run };
}
