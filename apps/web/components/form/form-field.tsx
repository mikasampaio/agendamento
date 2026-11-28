'use client';

import { ChevronDown } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { cn } from '../../lib/utils';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';

/** Atributos que ligam o controle ao rótulo, à ajuda e ao erro do campo. */
export type FieldControlProps = {
  id: string;
  'aria-invalid'?: true;
  'aria-describedby'?: string;
};

type FormFieldProps = {
  label: ReactNode;
  required?: boolean;
  helper?: ReactNode;
  error?: string;
  id?: string;
  className?: string;
  children: (control: FieldControlProps) => ReactNode;
};

// `.panel-main input/select` (panel.css, fora de camadas) vence utilitários; `!` garante o tamanho.
export const fieldControlClass = 'min-h-12! text-base! leading-6!';

/** Estrutura comum: rótulo, controle, ajuda e mensagem de erro anunciada por leitores de tela. */
export function FormField({
  label,
  required,
  helper,
  error,
  id,
  className,
  children,
}: FormFieldProps) {
  const generated = useId();
  const controlId = id ?? generated;
  const messageId = `${controlId}-message`;
  const message = error || helper;

  return (
    <div className={cn('grid content-start gap-2', className)}>
      <label htmlFor={controlId} className="font-semibold">
        {label}
        {required && (
          <span className="text-destructive" aria-hidden="true">
            {' '}
            *
          </span>
        )}
      </label>

      {children({
        id: controlId,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': message ? messageId : undefined,
      })}

      {message && (
        <p
          id={messageId}
          className={cn('text-sm', error ? 'text-destructive' : 'text-muted-foreground')}
        >
          {message}
        </p>
      )}
    </div>
  );
}

type FieldProps = Omit<FormFieldProps, 'children'>;

export function TextField({
  label,
  required,
  helper,
  error,
  id,
  className,
  ...props
}: FieldProps & Omit<React.ComponentProps<typeof Input>, 'id'>) {
  return (
    <FormField
      label={label}
      required={required}
      helper={helper}
      error={error}
      id={id}
      className={className}
    >
      {(control) => (
        <Input {...props} {...control} required={required} className={fieldControlClass} />
      )}
    </FormField>
  );
}

export function SelectField({
  label,
  required,
  helper,
  error,
  id,
  className,
  options,
  groups,
  placeholder,
  ...props
}: FieldProps &
  Omit<React.ComponentProps<'select'>, 'id' | 'children'> & {
    options?: readonly { value: string; label: string }[];
    /** Opções agrupadas (`<optgroup>`); grupos vazios são omitidos. */
    groups?: readonly { label: string; options: readonly { value: string; label: string }[] }[];
    placeholder?: string;
  }) {
  return (
    <FormField
      label={label}
      required={required}
      helper={helper}
      error={error}
      id={id}
      className={className}
    >
      {(control) => (
        <div className="relative">
          <select
            {...props}
            {...control}
            required={required}
            className={cn(
              fieldControlClass,
              'w-full cursor-pointer appearance-none rounded-full! border border-input bg-white py-2.5 pr-11! pl-4 outline-none transition-[border-color,box-shadow] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/15 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-destructive',
            )}
          >
            {placeholder !== undefined && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {options?.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
            {groups
              ?.filter((group) => group.options.length > 0)
              .map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </optgroup>
              ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
        </div>
      )}
    </FormField>
  );
}

export function TextareaField({
  label,
  required,
  helper,
  error,
  id,
  className,
  ...props
}: FieldProps & Omit<React.ComponentProps<typeof Textarea>, 'id'>) {
  return (
    <FormField
      label={label}
      required={required}
      helper={helper}
      error={error}
      id={id}
      className={className}
    >
      {(control) => (
        <Textarea
          {...props}
          {...control}
          required={required}
          className="min-h-28! rounded-2xl! text-base! leading-6!"
        />
      )}
    </FormField>
  );
}
