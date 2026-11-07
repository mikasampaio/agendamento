'use client';

import { useState } from 'react';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { api, isSessionError, type User } from '../../../../lib/api';
import { Avatar, Icon, PageHeader } from '../../../_components/panel-ui';
import { useSession } from '../../_components/user-context';

export function Profile() {
  const { user, onSessionExpired, onLogout, onUserSaved } = useSession();
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const dirty = name !== user.name || phone !== user.phone;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    setBusy(true);
    setError('');
    setMessage('');

    try {
      const updated = await api<User>('/auth/me', { name, phone }, 'PATCH');
      onUserSaved(updated);
      setMessage('Perfil atualizado com sucesso.');
    } catch (cause) {
      if (isSessionError(cause)) onSessionExpired();
      else setError(cause instanceof Error ? cause.message : 'Não foi possível salvar o perfil.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Meu perfil" subtitle="Seus dados como gestor da barbearia." />
      <div className="panel-content">
        {message && (
          <p className="success-notice" role="status">
            {message}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <form className="settings-form" data-dirty={dirty} onSubmit={(event) => void submit(event)}>
          <div className="settings-columns">
            <div className="settings-fields">
              <section className="settings-card">
                <div className="profile-summary">
                  <Avatar name={user.name} />
                  <div>
                    <strong>{user.name}</strong>
                    <small>Gestor da barbearia</small>
                  </div>
                </div>
                <fieldset className="editor-fields" disabled={busy}>
                  <div className="field-pair">
                    <label>
                      Nome *
                      <Input
                        name="name"
                        required
                        minLength={2}
                        maxLength={100}
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                      />
                      <small>Aparece na sidebar e no histórico dos agendamentos.</small>
                    </label>
                    <label>
                      Telefone *
                      <Input
                        name="phone"
                        type="tel"
                        required
                        minLength={8}
                        maxLength={25}
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                      />
                      <small>Com DDD.</small>
                    </label>
                  </div>
                  <label>
                    E-mail de identificação
                    <Input type="email" value={user.email} readOnly disabled />
                    <small>Usado para entrar. Não pode ser alterado nesta versão.</small>
                  </label>
                </fieldset>
              </section>
              <section className="settings-card">
                <h2>Sessão</h2>
                <p>
                  Encerre o acesso neste dispositivo. Para voltar, entre com seu e-mail e senha.
                </p>
                <Button type="button" disabled={busy} className="inline-icon" onClick={onLogout}>
                  <Icon name="logout" />
                  Sair
                </Button>
              </section>
            </div>
            <aside className="settings-card">
              <h2 className="inline-icon">
                <Icon name="lock" />
                Senha
              </h2>
              <p>Para trocar a senha, saia e use “Esqueci minha senha” na tela de entrada.</p>
            </aside>
          </div>
          <div className="save-bar">
            <span>{dirty ? 'Alterações não salvas' : 'Nenhuma alteração pendente'}</span>
            <div>
              <Button
                type="button"
                disabled={busy || !dirty}
                onClick={() => {
                  setName(user.name);
                  setPhone(user.phone);
                }}
              >
                Descartar alterações
              </Button>
              <Button className="primary-action" disabled={busy || !dirty} type="submit">
                {busy ? 'Salvando…' : 'Salvar alterações'}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </>
  );
}
