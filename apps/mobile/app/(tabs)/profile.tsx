import { Link, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { BOTTOM_NAV_SPACE, Button, Field, Loading, Message, Screen } from '../../src/components/ui';
import { useTask } from '../../src/hooks';
import { useSession } from '../../src/session';

export default function Profile() {
  const { user, status, client, message } = useSession();
  const task = useTask();
  const profileId = useRef<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    if (user && profileId.current !== user.id) {
      profileId.current = user.id;
      setName(user.name);
      setPhone(user.phone);
    } else if (status === 'anonymous') {
      profileId.current = null;
      setName('');
      setPhone('');
    }
  }, [user, status]);

  if (status === 'loading') return <Loading />;

  if (status === 'error')
    return (
      <Screen title="Verificar sessão">
        <Message text={message} />
        <Button title="Tentar novamente" onPress={() => void client.restore()} />
        <Button title="Sair" onPress={() => void task.run(() => client.logout())} />
      </Screen>
    );

  // Portão na própria aba (não um `Redirect` que substitui a pilha): o voltar nativo retorna à
  // aba inicial em vez de sair do app, e o login é empilhado por cima. Igual à aba de reservas.
  if (!user)
    return (
      <Screen title="Meu perfil">
        <Message text="Entre na sua conta para ver e gerenciar seu perfil." />
        <Button title="Entrar" onPress={() => router.push('/login')} />
      </Screen>
    );

  return (
    <Screen title="Meu perfil">
      <Link href="/">Catálogo e estabelecimento</Link>
      <Message text={user.email} />
      <Field
        label="Nome"
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        maxLength={100}
      />
      <Field
        label="Telefone"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        maxLength={25}
      />
      <Button
        title={task.busy ? 'Salvando…' : 'Salvar perfil'}
        disabled={task.busy}
        onPress={() =>
          void task.run(async () => {
            await client.updateProfile(name, phone);
            task.setMessage('Perfil atualizado.');
          })
        }
      />
      <Message text={task.message} />
      <Button
        title="Sair"
        disabled={task.busy}
        onPress={() => void task.run(() => client.logout())}
      />

      {/* Reserva o espaço da pílula flutuante das abas sobre o conteúdo. */}
      <View style={{ height: BOTTOM_NAV_SPACE }} />
    </Screen>
  );
}
