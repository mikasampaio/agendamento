'use client';

import { useMutation } from '@tanstack/react-query';
import { LoaderCircle } from 'lucide-react';
import { useRef } from 'react';
import {
  formatPostalCode,
  lookupPostalCode,
  type PostalCodeAddress,
  PostalCodeNotFoundError,
  postalCodeDigits,
} from '../../lib/address';
import { Input } from '../ui/input';
import { FormField, fieldControlClass } from './form-field';

type PostalCodeFieldProps = {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  onAddress: (address: PostalCodeAddress) => void;
  error?: string;
  disabled?: boolean;
  name?: string;
  ref?: React.Ref<HTMLInputElement>;
  className?: string;
};

/** CEP com máscara 00000-000; ao completar 8 dígitos consulta o ViaCEP e entrega o endereço. */
export function PostalCodeField({
  value,
  onChange,
  onBlur,
  onAddress,
  error,
  disabled,
  name,
  ref,
  className,
}: PostalCodeFieldProps) {
  const latest = useRef(postalCodeDigits(value));

  const lookup = useMutation({
    mutationFn: (digits: string) => lookupPostalCode(digits),
    onSuccess: (address, digits) => {
      if (digits === latest.current) onAddress(address);
    },
  });

  function change(next: string) {
    const formatted = formatPostalCode(next);
    const digits = postalCodeDigits(formatted);
    const changed = digits !== latest.current;

    latest.current = digits;
    onChange(formatted);

    if (digits.length === 8 && changed) lookup.mutate(digits);
    else if (digits.length < 8) lookup.reset();
  }

  const lookupFailed = lookup.isError && lookup.variables === latest.current;

  const helper = lookup.isPending
    ? 'Buscando endereço…'
    : lookupFailed
      ? lookup.error instanceof PostalCodeNotFoundError
        ? lookup.error.message
        : 'Não foi possível consultar o CEP agora. Preencha o endereço manualmente.'
      : lookup.isSuccess && lookup.variables === latest.current
        ? 'Endereço preenchido pelo CEP. Confira os dados.'
        : 'Digite o CEP para preencher o endereço.';

  return (
    <FormField label="CEP" required helper={helper} error={error} className={className}>
      {(control) => (
        <div className="relative">
          <Input
            {...control}
            ref={ref}
            name={name}
            value={formatPostalCode(value)}
            onChange={(event) => change(event.target.value)}
            onBlur={onBlur}
            disabled={disabled}
            required
            inputMode="numeric"
            autoComplete="postal-code"
            placeholder="00000-000"
            maxLength={9}
            aria-busy={lookup.isPending || undefined}
            className={fieldControlClass}
          />
          {lookup.isPending && (
            <LoaderCircle
              className="absolute top-1/2 right-4 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
              aria-hidden="true"
            />
          )}
        </div>
      )}
    </FormField>
  );
}
