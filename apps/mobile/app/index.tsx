import { Redirect } from 'expo-router';
import { useSession } from '../src/session';
import { Button, Loading, Message, Screen } from '../src/ui';
export default function Home() {
  const { status, client, message } = useSession();
  if (status === 'loading') return <Loading />;
  if (status === 'error')
    return (
      <Screen title="Verificar sessão">
        <Message text={message} />
        <Button title="Tentar novamente" onPress={() => void client.restore()} />
        <Button title="Sair deste aparelho" onPress={() => void client.logout()} />
      </Screen>
    );
  return <Redirect href={status === 'authenticated' ? '/profile' : '/login'} />;
}
