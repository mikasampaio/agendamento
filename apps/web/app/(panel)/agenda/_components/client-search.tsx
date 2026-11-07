'use client';

import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import type { ClientOption, Page } from '../../../../lib/appointments';

export function ClientSearch({
  kind,
  onKindChange,
  search,
  onSearchChange,
  clients,
  client,
  onClientSelect,
  name,
  onNameChange,
  phone,
  onPhoneChange,
  onSearch,
}: {
  kind: 'REGISTERED' | 'WALK_IN';
  onKindChange: (kind: 'REGISTERED' | 'WALK_IN') => void;
  search: string;
  onSearchChange: (value: string) => void;
  clients: Page<{ clients: ClientOption[] }> | null;
  client: ClientOption | null;
  onClientSelect: (client: ClientOption) => void;
  name: string;
  onNameChange: (value: string) => void;
  phone: string;
  onPhoneChange: (value: string) => void;
  onSearch: (page?: number) => void;
}) {
  return (
    <>
      <label>
        Tipo de cliente
        <select value={kind} onChange={(event) => onKindChange(event.target.value as typeof kind)}>
          <option value="REGISTERED">Cliente cadastrado</option>
          <option value="WALK_IN">Cliente de balcão</option>
        </select>
      </label>
      {kind === 'REGISTERED' ? (
        <>
          <label>
            Buscar por nome, e-mail ou telefone
            <Input
              value={search}
              maxLength={100}
              onChange={(event) => onSearchChange(event.target.value)}
            />
          </label>
          <Button
            type="button"
            disabled={search.trim().length < 2}
            onClick={() => void onSearch()}
          >
            Buscar clientes
          </Button>
          {clients && !clients.clients.length && (
            <p>Nenhum cliente encontrado. Use balcão se a pessoa não tiver conta.</p>
          )}
          {clients && (
            <>
              <ul>
                {clients.clients.map((candidate) => (
                  <li key={candidate.id}>
                    <Button
                      type="button"
                      aria-pressed={client?.id === candidate.id}
                      onClick={() => onClientSelect(candidate)}
                    >
                      {candidate.name} · {candidate.email} · {candidate.phone}
                    </Button>
                  </li>
                ))}
              </ul>
              <p>
                Página {clients.page} · {clients.total} resultado(s)
              </p>
              <Button
                type="button"
                disabled={clients.page <= 1}
                onClick={() => void onSearch(clients.page - 1)}
              >
                Clientes anteriores
              </Button>
              <Button
                type="button"
                disabled={clients.page * clients.pageSize >= clients.total}
                onClick={() => void onSearch(clients.page + 1)}
              >
                Próximos clientes
              </Button>
            </>
          )}
          {client && (
            <p>
              Conta selecionada: {client.name} · {client.email}
            </p>
          )}
        </>
      ) : (
        <>
          <p>
            Este contato pertence apenas à reserva. Mesmo telefone de uma conta não cria vínculo
            nem acesso.
          </p>
          <label>
            Nome do cliente de balcão
            <Input
              value={name}
              minLength={2}
              maxLength={100}
              onChange={(event) => onNameChange(event.target.value)}
            />
          </label>
          <label>
            Telefone do cliente de balcão
            <Input
              type="tel"
              value={phone}
              maxLength={25}
              onChange={(event) => onPhoneChange(event.target.value)}
            />
          </label>
        </>
      )}
    </>
  );
}
