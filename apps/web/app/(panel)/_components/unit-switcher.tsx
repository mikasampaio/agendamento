'use client';

import { Building2, ChevronsUpDown, LoaderCircle } from 'lucide-react';
import { Fragment, type ReactNode } from 'react';
import { Button } from '../../../components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../../components/ui/dropdown-menu';
import { useUnitState } from '../../../lib/unit-context';
import { ErrorBanner } from '../../_components/feedback';

/** Seletor da unidade em uso. Com uma só unidade acessível, mostra apenas o nome. */
export function UnitSwitcher({ onSelect }: { onSelect: (unitId: number) => void }) {
  const { units, unit } = useUnitState();

  if (!unit) return null;

  if (units.length === 1)
    return (
      <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
        <Building2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="truncate">{unit.name}</span>
      </span>
    );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="h-9 max-w-72 rounded-full! px-3"
          aria-label={`Unidade: ${unit.name}. Trocar unidade`}
        >
          <Building2 className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{unit.name}</span>
          <ChevronsUpDown className="size-4 shrink-0 opacity-60" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-64 font-[Manrope,sans-serif]">
        <DropdownMenuLabel>Unidade</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          value={String(unit.id)}
          onValueChange={(value) => onSelect(Number(value))}
        >
          {units.map((item) => (
            <DropdownMenuRadioItem key={item.id} value={String(item.id)}>
              <span className="truncate">{item.name}</span>
              {!item.active && (
                <span className="ml-auto text-xs text-muted-foreground">inativa</span>
              )}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Exibe o conteúdo do painel só com uma unidade em uso (exceto páginas que não dependem dela, como
 * Unidades). Trocar a unidade remonta o conteúdo, descartando filtros e diálogos da anterior.
 */
export function UnitGate({
  owner,
  allowWithoutUnit,
  children,
}: {
  owner: boolean;
  allowWithoutUnit: boolean;
  children: ReactNode;
}) {
  const { unit, query } = useUnitState();

  if (query.isPending)
    return (
      <p role="status" className="flex items-center gap-2 p-6 text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        Carregando unidades…
      </p>
    );

  if (query.isError && !query.data)
    return (
      <div className="p-6">
        <ErrorBanner
          error={query.error.message || 'Não foi possível carregar as unidades.'}
          onRetry={() => void query.refetch()}
        />
      </div>
    );

  if (!unit && !allowWithoutUnit)
    return (
      <div className="grid min-h-[60dvh] place-items-center p-6">
        <div
          role="status"
          className="grid max-w-md gap-2 rounded-2xl border bg-white px-8 py-10 text-center shadow-xs"
        >
          <p className="text-lg font-semibold">Nenhuma unidade disponível</p>
          <p className="text-sm text-muted-foreground">
            {owner
              ? 'Cadastre a primeira unidade em Unidades.'
              : 'Peça ao dono da rede acesso a uma unidade.'}
          </p>
        </div>
      </div>
    );

  return (
    <Fragment key={unit?.id ?? 'none'}>
      {unit && !unit.active && !allowWithoutUnit && (
        <p className="error-notice mx-4 mt-4 md:mx-6" role="status">
          Unidade desativada: não aparece no app e não aceita novas reservas. As reservas existentes
          continuam aqui.
        </p>
      )}
      {children}
    </Fragment>
  );
}
