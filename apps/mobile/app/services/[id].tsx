import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import {
  money,
  type Professional,
  publicRequest,
  type Selection,
  type Service,
  useCatalogQuery,
} from '../../src/catalog';
import { Button, Message, Screen, useTask } from '../../src/ui';

export default function ServiceDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [selection, setSelection] = useState<Selection | null>(null);
  const generation = useRef(0);
  const task = useTask();
  const query = useCatalogQuery(`service-${id}`, async (signal) => {
    const [service, professionals] = await Promise.all([
      publicRequest<Service>(`services/${id}`, signal),
      publicRequest<Professional[]>(`services/${id}/professionals`, signal),
    ]);

    return { service, professionals };
  });

  useEffect(() => {
    if (query.isFetching) {
      generation.current++;
      setSelection(null);
      task.setMessage('');
    }

    return () => {
      generation.current++;
    };
  }, [query.isFetching, task.setMessage]);

  async function select(professionalId: string) {
    const version = generation.current;
    setSelection(null);

    await task.run(async () => {
      const current = await publicRequest<Selection>(
        `services/${id}/professionals/${professionalId}`,
      );

      if (version === generation.current) setSelection(current);
    });
  }

  return (
    <Screen title="Detalhes do serviço">
      <Link href="/">Voltar ao catálogo</Link>
      <Button
        title={query.isFetching ? 'Atualizando…' : 'Atualizar disponibilidade'}
        disabled={query.isFetching || task.busy}
        onPress={() => void query.refetch()}
      />
      {query.isPending && (
        <ActivityIndicator accessibilityLabel="Carregando serviço e profissionais" />
      )}
      {query.isError && <Message text={query.error.message} />}
      {query.data && !query.isError && (
        <>
          <Text accessibilityRole="header">{query.data.service.name}</Text>
          <Text>{query.data.service.description}</Text>
          <Text>
            {money(query.data.service.priceCents)} · {query.data.service.durationMinutes} minutos
          </Text>
          <Text accessibilityRole="header">Escolha um profissional</Text>
          {!query.data.professionals.length && (
            <Message text="Nenhum profissional habilitado disponível para este serviço." />
          )}
          {query.data.professionals.map((professional) => (
            <View key={professional.id} style={{ gap: 8, paddingVertical: 12 }}>
              <Text>{professional.name}</Text>
              <Text>{professional.bio}</Text>
              <Button
                title={`Selecionar ${professional.name}`}
                disabled={task.busy || query.isFetching}
                onPress={() => void select(professional.id)}
              />
            </View>
          ))}
          {task.busy && <Message text="Validando seleção…" />}
          {selection && (
            <Message
              text={`${selection.professional.name} selecionado para ${selection.service.name}: ${money(selection.service.priceCents)}, ${selection.service.durationMinutes} minutos. Nenhum horário foi reservado; agendamento será disponibilizado em outra etapa.`}
            />
          )}
        </>
      )}
      <Message text={task.message} />
    </Screen>
  );
}
