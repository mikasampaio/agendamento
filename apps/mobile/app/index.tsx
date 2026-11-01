import { Link } from 'expo-router';
import { ActivityIndicator, Linking, Text, View } from 'react-native';
import {
  demoStatus,
  type Establishment,
  money,
  publicRequest,
  type Service,
  useCatalogQuery,
} from '../src/catalog';
import { useSession } from '../src/session';
import { Button, Message, Screen, useTask } from '../src/ui';

export default function Home() {
  const { status, client, message } = useSession();
  const task = useTask();
  const demo = useCatalogQuery('demo-status', (signal) => demoStatus(signal));
  const query = useCatalogQuery('home', async (signal) => {
    const [establishment, services] = await Promise.all([
      publicRequest<Establishment>('establishment', signal),
      publicRequest<Service[]>('services', signal),
    ]);

    return { establishment, services };
  });

  return (
    <Screen title={query.data?.establishment.name ?? 'Barbearia'}>
      {demo.data?.readOnly && (
        <Message text="Demonstração pública somente leitura. Use a conta de cliente do README. Alterações e cadastro estão disponíveis na execução local." />
      )}
      <Link href={status === 'authenticated' ? '/profile' : '/login'}>
        {status === 'authenticated' ? 'Meu perfil' : 'Entrar ou criar conta'}
      </Link>
      {status === 'authenticated' && <Link href="/appointments">Meus agendamentos</Link>}
      {status === 'error' && (
        <>
          <Message text={message} />
          <Button title="Verificar sessão novamente" onPress={() => void client.restore()} />
        </>
      )}
      <Button
        title={query.isFetching ? 'Atualizando…' : 'Atualizar catálogo'}
        disabled={query.isFetching}
        onPress={() => void query.refetch()}
      />
      {query.isPending && <ActivityIndicator accessibilityLabel="Carregando catálogo" />}
      {query.isError && <Message text={query.error.message} />}
      {query.data && !query.isError && (
        <>
          <Text>{query.data.establishment.address}</Text>
          <Text>Horário local: {query.data.establishment.timezone}</Text>
          <Text>Contato: {query.data.establishment.phone}</Text>
          <Button
            title="Ligar para a barbearia"
            disabled={task.busy}
            onPress={() =>
              void task.run(async () => {
                const phone = query.data.establishment.phone.replace(/[^+0-9]/g, '');

                await Linking.openURL(`tel:${phone}`);
              })
            }
          />
          <Message text={task.message} />
          <Text accessibilityRole="header">Nossos serviços</Text>
          {!query.data.services.length && <Message text="Nenhum serviço disponível no momento." />}
          {query.data.services.map((service) => (
            <View key={service.id} style={{ gap: 8, paddingVertical: 12 }}>
              <Text accessibilityRole="header">{service.name}</Text>
              <Text>{service.description}</Text>
              <Text>
                {money(service.priceCents)} · {service.durationMinutes} minutos
              </Text>
              <Link href={{ pathname: '/services/[id]', params: { id: service.id } }}>
                Ver detalhes e profissionais
              </Link>
            </View>
          ))}
        </>
      )}
    </Screen>
  );
}
