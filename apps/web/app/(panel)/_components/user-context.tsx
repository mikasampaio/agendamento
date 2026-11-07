'use client';

import { createContext, useContext } from 'react';
import type { User } from '../../../lib/api';

export type SessionCtx = {
  userId: string;
  user: User;
  onSessionExpired: () => void;
  onLogout: () => void;
  onUserSaved: (user: User) => void;
};

export const UserContext = createContext<SessionCtx | null>(null);

export function useSession(): SessionCtx {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error('useSession must be inside PanelShell');
  return ctx;
}
