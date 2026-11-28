import { useMutation } from '@tanstack/react-query';
import { api, type User } from '../api';

export type ProfileInput = { name: string; phone: string };

/** O perfil vem da sessão do painel (PanelShell); quem chama atualiza o contexto com o retorno. */
export function useUpdateProfile() {
  return useMutation({
    mutationFn: (input: ProfileInput) => api<User>('/auth/me', input, 'PATCH'),
  });
}
