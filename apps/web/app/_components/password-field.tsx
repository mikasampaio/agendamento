'use client';

import { useId, useState } from 'react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Icon } from './panel-ui';

export function PasswordField({
  label,
  name,
  newPassword = false,
}: {
  label: string;
  name: string;
  newPassword?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const id = useId();

  return (
    <div className="password-field">
      <label htmlFor={id}>{label}</label>
      <div className="password-control">
        <Input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          autoComplete={newPassword ? 'new-password' : 'current-password'}
          required
          minLength={newPassword ? 12 : undefined}
          maxLength={128}
          placeholder={newPassword ? 'Digite uma nova senha' : 'Digite sua senha'}
          aria-describedby={newPassword ? `${id}-help` : undefined}
        />
        <Button
          type="button"
          aria-label={`${visible ? 'Ocultar' : 'Mostrar'} ${label.toLocaleLowerCase('pt-BR')}`}
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          <Icon name="eye" />
        </Button>
      </div>
      {newPassword && <small id={`${id}-help`}>De 12 a 128 caracteres.</small>}
    </div>
  );
}
