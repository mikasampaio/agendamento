'use client';

import { Controller, type UseFormReturn } from 'react-hook-form';
import { z } from 'zod';
import {
  FormField,
  fieldControlClass,
  SelectField,
  TextField,
} from '../../../components/form/form-field';
import { PostalCodeField } from '../../../components/form/postal-code-field';
import { PhoneInput } from '../../../components/phone-input';
import { BRAZILIAN_STATES, isBrazilianState, postalCodeDigits } from '../../../lib/address';
import type { Establishment, EstablishmentInput } from '../../../lib/catalog';
import { formatPhone, isCompletePhone, phoneDigits } from '../../../lib/phone';

const text = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, min === 1 ? `Informe ${label}.` : `Informe pelo menos ${min} caracteres.`)
    .max(max, `Use no máximo ${max} caracteres.`);

/**
 * Dados e endereço de uma unidade (configurações e nova unidade). `timezone` só é exigido na
 * criação; em Configurações o fuso tem tela própria.
 */
export const unitFormSchema = z.object({
  name: text(2, 100, 'o nome'),
  phone: z.string().refine(isCompletePhone, 'Informe DDD e número completos.'),
  postalCode: z
    .string()
    .refine((value) => postalCodeDigits(value).length === 8, 'Informe os 8 dígitos do CEP.'),
  street: text(2, 200, 'a rua'),
  number: text(1, 20, 'o número'),
  complement: z.string().trim().max(100, 'Use no máximo 100 caracteres.'),
  neighborhood: text(2, 100, 'o bairro'),
  city: text(2, 100, 'a cidade'),
  state: z.string().refine(isBrazilianState, 'Selecione a UF.'),
  timezone: z.string(),
});

export type UnitFormValues = z.input<typeof unitFormSchema>;

const stateOptions = BRAZILIAN_STATES.map((state) => ({ value: state, label: state }));

export const emptyUnitForm: UnitFormValues = {
  name: '',
  phone: '',
  postalCode: '',
  street: '',
  number: '',
  complement: '',
  neighborhood: '',
  city: '',
  state: '',
  timezone: '',
};

export function unitFormValues(establishment: Establishment): UnitFormValues {
  return {
    name: establishment.name,
    phone: formatPhone(establishment.phone),
    postalCode: establishment.postalCode ?? '',
    street: establishment.street ?? '',
    number: establishment.number ?? '',
    complement: establishment.complement,
    neighborhood: establishment.neighborhood ?? '',
    city: establishment.city ?? '',
    state: establishment.state ?? '',
    timezone: establishment.timezone,
  };
}

export function toEstablishmentInput(values: UnitFormValues): EstablishmentInput {
  const { timezone: _timezone, ...parsed } = unitFormSchema.parse(values);

  return {
    ...parsed,
    phone: phoneDigits(parsed.phone),
    postalCode: postalCodeDigits(parsed.postalCode),
    state: parsed.state as EstablishmentInput['state'],
  };
}

type FieldsProps = { form: UseFormReturn<UnitFormValues>; disabled: boolean };

export function ContactFields({ form, disabled: _disabled }: FieldsProps) {
  const {
    control,
    register,
    formState: { errors },
  } = form;

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <TextField
        label="Nome da barbearia"
        required
        maxLength={100}
        error={errors.name?.message}
        {...register('name')}
      />

      <Controller
        control={control}
        name="phone"
        render={({ field }) => (
          <FormField label="Telefone de contato" required error={errors.phone?.message}>
            {(controlProps) => (
              <PhoneInput
                {...controlProps}
                ref={field.ref}
                name={field.name}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                className={fieldControlClass}
              />
            )}
          </FormField>
        )}
      />
    </div>
  );
}

export function AddressFields({ form, disabled }: FieldsProps) {
  const {
    control,
    register,
    setValue,
    setFocus,
    formState: { errors },
  } = form;

  return (
    <div className="grid gap-6 md:grid-cols-6">
      <Controller
        control={control}
        name="postalCode"
        render={({ field }) => (
          <PostalCodeField
            className="md:col-span-2"
            ref={field.ref}
            name={field.name}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            error={errors.postalCode?.message}
            disabled={disabled}
            onAddress={(address) => {
              const options = { shouldDirty: true, shouldValidate: true };

              if (address.street) setValue('street', address.street, options);
              if (address.neighborhood) setValue('neighborhood', address.neighborhood, options);

              setValue('city', address.city, options);
              setValue('state', address.state, options);
              setFocus(address.street ? 'number' : 'street');
            }}
          />
        )}
      />

      <TextField
        className="md:col-span-4"
        label="Rua"
        required
        maxLength={200}
        autoComplete="address-line1"
        error={errors.street?.message}
        {...register('street')}
      />

      <TextField
        className="md:col-span-2"
        label="Número"
        required
        maxLength={20}
        helper="Use S/N se não houver."
        error={errors.number?.message}
        {...register('number')}
      />

      <TextField
        className="md:col-span-4"
        label="Complemento"
        maxLength={100}
        placeholder="Sala, loja, bloco…"
        autoComplete="address-line2"
        error={errors.complement?.message}
        {...register('complement')}
      />

      <TextField
        className="md:col-span-2"
        label="Bairro"
        required
        maxLength={100}
        error={errors.neighborhood?.message}
        {...register('neighborhood')}
      />

      <TextField
        className="md:col-span-3"
        label="Cidade"
        required
        maxLength={100}
        autoComplete="address-level2"
        error={errors.city?.message}
        {...register('city')}
      />

      <SelectField
        className="md:col-span-1"
        label="UF"
        required
        placeholder="UF"
        options={stateOptions}
        autoComplete="address-level1"
        error={errors.state?.message}
        {...register('state')}
      />
    </div>
  );
}
