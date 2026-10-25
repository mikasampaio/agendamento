import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { Manager } from './ui/manager';
export default async function Home() {
  const store = await cookies();
  const access = store.get('bar_access')?.value;
  if (!access) redirect(store.has('bar_refresh') ? '/renew' : '/login');
  const response = await fetch(
    `${process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}/management/me`,
    { cache: 'no-store', headers: { Cookie: `bar_access=${encodeURIComponent(access)}` } },
  ).catch(() => null);
  if (!response)
    return (
      <main>
        <h1>Servidor indisponível</h1>
        <p>Não foi possível verificar sua sessão.</p>
        <a href="/">Tentar novamente</a>
      </main>
    );
  if (response.status === 401) redirect(store.has('bar_refresh') ? '/renew' : '/login');
  if (response.status === 403) redirect('/login?reason=permission');
  if (!response.ok)
    return (
      <main>
        <h1>Erro ao verificar sessão</h1>
        <a href="/">Tentar novamente</a>
      </main>
    );
  return <Manager />;
}
