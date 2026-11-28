'use client';

import type * as React from 'react';
import { centsFromInput, formatCents } from '../lib/currency';
import { Input } from './ui/input';

type CurrencyInputProps = Omit<
  React.ComponentProps<typeof Input>,
  'type' | 'value' | 'onChange' | 'inputMode'
> & {
  /** Valor em centavos inteiros. */
  value: number;
  onChange: (cents: number) => void;
};

/** Campo em reais com máscara "R$ 0,00"; emite centavos inteiros. */
export function CurrencyInput({ value, onChange, ...props }: CurrencyInputProps) {
  return (
    <Input
      {...props}
      type="text"
      inputMode="numeric"
      value={formatCents(value)}
      onChange={(event) => onChange(centsFromInput(event.target.value))}
      onFocus={(event) => {
        // Mantém o cursor no fim, onde os dígitos entram.
        const input = event.currentTarget;
        requestAnimationFrame(() =>
          input.setSelectionRange(input.value.length, input.value.length),
        );
        props.onFocus?.(event);
      }}
    />
  );
}
