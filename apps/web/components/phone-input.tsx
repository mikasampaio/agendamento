'use client';

import type * as React from 'react';
import { formatPhone } from '../lib/phone';
import { Input } from './ui/input';

type PhoneInputProps = Omit<React.ComponentProps<typeof Input>, 'type' | 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
};

/** Campo de telefone brasileiro com máscara (11) 99999-0000; emite o valor já formatado. */
export function PhoneInput({ value, onChange, ...props }: PhoneInputProps) {
  return (
    <Input
      {...props}
      type="tel"
      inputMode="numeric"
      autoComplete="tel-national"
      placeholder="(00) 00000-0000"
      maxLength={15}
      value={formatPhone(value)}
      onChange={(event) => onChange(formatPhone(event.target.value))}
    />
  );
}
