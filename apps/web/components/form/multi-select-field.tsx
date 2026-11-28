'use client';

import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { FormField } from './form-field';

export type MultiSelectOption = { value: string; label: string };

/**
 * Seleção múltipla com rótulo/ajuda/erro de `FormField`. O menu continua aberto a cada marcação
 * (shadcn DropdownMenu + CheckboxItem, sem dependências extras).
 */
export function MultiSelectField({
  label,
  options,
  value,
  onChange,
  onBlur,
  placeholder = 'Selecione',
  emptyMessage = 'Nenhuma opção disponível.',
  helper,
  error,
  required,
  disabled,
  className,
}: {
  label: ReactNode;
  options: readonly MultiSelectOption[];
  value: readonly string[];
  onChange: (value: string[]) => void;
  onBlur?: () => void;
  placeholder?: string;
  emptyMessage?: string;
  helper?: ReactNode;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const selected = options.filter((option) => value.includes(option.value));

  function toggle(optionValue: string, checked: boolean) {
    onChange(checked ? [...value, optionValue] : value.filter((item) => item !== optionValue));
  }

  return (
    <FormField
      label={label}
      required={required}
      helper={helper}
      error={error}
      className={className}
    >
      {(control) => (
        <DropdownMenu onOpenChange={(open) => !open && onBlur?.()}>
          <DropdownMenuTrigger asChild disabled={disabled}>
            <button
              type="button"
              {...control}
              className={cn(
                'flex min-h-12 w-full cursor-pointer items-center gap-2 rounded-3xl border border-input bg-white py-2 pr-4 pl-3 text-left text-base transition-[border-color,box-shadow] outline-none',
                'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/15 data-[state=open]:border-ring data-[state=open]:ring-3 data-[state=open]:ring-ring/15',
                'disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive',
              )}
            >
              <span className="flex min-w-0 flex-1 flex-wrap gap-1.5">
                {selected.length === 0 && (
                  <span className="px-1 text-muted-foreground">{placeholder}</span>
                )}

                {selected.map((option) => (
                  <span
                    key={option.value}
                    className="rounded-full bg-accent px-3 py-1 text-sm font-medium text-accent-foreground"
                  >
                    {option.label}
                  </span>
                ))}
              </span>

              <ChevronDown className="size-4 flex-none text-muted-foreground" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent
            align="start"
            className="w-(--radix-dropdown-menu-trigger-width) text-base"
          >
            {options.length === 0 && (
              <p className="px-3 py-2 text-sm text-muted-foreground">{emptyMessage}</p>
            )}

            {options.map((option) => (
              <DropdownMenuCheckboxItem
                key={option.value}
                checked={value.includes(option.value)}
                onCheckedChange={(checked) => toggle(option.value, checked === true)}
                onSelect={(event) => event.preventDefault()}
                className="min-h-11 text-base"
              >
                {option.label}
              </DropdownMenuCheckboxItem>
            ))}

            {selected.length > 0 && (
              <>
                <DropdownMenuSeparator />
                <p className="px-3 py-1.5 text-sm text-muted-foreground">
                  {selected.length} de {options.length} selecionado(s)
                </p>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </FormField>
  );
}
