'use client';

import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { isSessionError } from './api';
import { useUnits } from './hooks/use-units';
import type { Unit } from './units';

type UnitState = {
  units: Unit[];
  /** Unidade em uso no painel; nula enquanto carrega ou se não houver acesso a nenhuma. */
  unit: Unit | null;
  setUnitId: (unitId: number) => void;
  query: ReturnType<typeof useUnits>;
};

const UnitContext = createContext<UnitState | null>(null);

/**
 * Unidades acessíveis e a selecionada. A escolha fica só em memória: ao recarregar, volta para a
 * primeira unidade ativa. A API valida o acesso a cada chamada; o seletor é apenas conveniência.
 */
export function UnitProvider({
  enabled,
  onSessionError,
  children,
}: {
  enabled: boolean;
  onSessionError: () => void;
  children: ReactNode;
}) {
  const query = useUnits(enabled);
  const [selected, setSelected] = useState<number | null>(null);
  const units = query.data ?? [];
  const unit =
    units.find((item) => item.id === selected) ??
    units.find((item) => item.active) ??
    units[0] ??
    null;

  useEffect(() => {
    if (query.error && isSessionError(query.error)) onSessionError();
  }, [query.error, onSessionError]);

  return (
    <UnitContext value={{ units, unit, setUnitId: setSelected, query }}>{children}</UnitContext>
  );
}

export function useUnitState(): UnitState {
  const state = useContext(UnitContext);

  if (!state) throw new Error('useUnitState must be inside UnitProvider');

  return state;
}

/** Unidade em uso; só chamar em conteúdo exibido depois de haver unidade (ver UnitGate). */
export function useUnit(): Unit {
  const { unit } = useUnitState();

  if (!unit) throw new Error('Nenhuma unidade selecionada.');

  return unit;
}

export const useUnitId = () => useUnit().id;
