import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, TextInput, View } from 'react-native';
import {
  type Availability,
  type AvailabilityPolicy,
  availabilityRequest,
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
  const [date, setDate] = useState('');
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [selectedStartAt, setSelectedStartAt] = useState('');
  const generation = useRef(0);
  const task = useTask();
  const query = useCatalogQuery(`service-${id}`, async (signal) => {
    const [service, professionals, policy] = await Promise.all([
      publicRequest<Service>(`services/${id}`, signal),
      publicRequest<Professional[]>(`services/${id}/professionals`, signal),
      availabilityRequest<AvailabilityPolicy>('policy', signal),
    ]);

    return { service, professionals, policy };
  });

  useEffect(() => {
    if (query.data?.policy.today && !date) setDate(query.data.policy.today);
  }, [date, query.data?.policy.today]);

  useEffect(() => {
    if (query.isFetching) {
      generation.current++;
      setAvailability(null);
      setSelectedStartAt('');
      task.setMessage('');
    }

    return () => {
      generation.current++;
    };
  }, [query.isFetching, task.setMessage]);

  useEffect(() => {
    if (!query.data) return;

    setSelection((current) => {
      const professional = query.data.professionals.find(
        ({ id }) => id === current?.professional.id,
      );

      return professional ? { service: query.data.service, professional } : null;
    });
  }, [query.data]);

  async function select(professionalId: string) {
    const version = ++generation.current;
    setSelection(null);
    setAvailability(null);
    setSelectedStartAt('');

    await task.run(async () => {
      const current = await publicRequest<Selection>(
        `services/${id}/professionals/${professionalId}`,
      );

      if (version === generation.current) setSelection(current);
    });
  }

  async function loadAvailability() {
    if (!selection || !date) return;

    const version = ++generation.current;
    setAvailability(null);
    setSelectedStartAt('');

    await task.run(async () => {
      const params = new URLSearchParams({
        serviceId: selection.service.id,
        professionalId: selection.professional.id,
        date,
      });
      const result = await availabilityRequest<Availability>(`slots?${params}`);

      if (version === generation.current) setAvailability(result);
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
                selected={selection?.professional.id === professional.id}
                disabled={task.busy || query.isFetching}
                onPress={() => void select(professional.id)}
              />
            </View>
          ))}
          {task.busy && <Message text="Validando seleção…" />}
          {selection && (
            <View style={{ gap: 12 }}>
              <Message
                text={`${selection.professional.name} selecionado para ${selection.service.name}: ${money(selection.service.priceCents)}, ${selection.service.durationMinutes} minutos.`}
              />
              <Text accessibilityRole="header">Escolha a data</Text>
              <Text>
                Datas no fuso {query.data.policy.timezone}, de {query.data.policy.today} até{' '}
                {query.data.policy.maximumDate}.
              </Text>
              <TextInput
                accessibilityLabel="Data do atendimento no formato ano mês dia"
                value={date}
                placeholder="AAAA-MM-DD"
                autoCapitalize="none"
                onChangeText={(value) => {
                  generation.current++;
                  setDate(value);
                  setAvailability(null);
                  setSelectedStartAt('');
                  task.setMessage('');
                }}
                style={{ borderWidth: 1, borderRadius: 6, padding: 12 }}
              />
              <Button
                title={task.busy ? 'Consultando…' : 'Consultar horários'}
                disabled={task.busy || query.isFetching || !date}
                onPress={() => void loadAvailability()}
              />
              {availability && !availability.slots.length && (
                <Message text="Não há horários disponíveis nessa data. Escolha outra data ou atualize." />
              )}
              {availability?.slots.map((slot) => (
                <Button
                  key={slot.startAt}
                  title={`${slot.localTime}${selectedStartAt === slot.startAt ? ' — selecionado' : ''}`}
                  disabled={task.busy}
                  selected={selectedStartAt === slot.startAt}
                  onPress={() => setSelectedStartAt(slot.startAt)}
                />
              ))}
              {selectedStartAt && (
                <View style={{ gap: 8 }}>
                  <Message text="Horário selecionado. A confirmação revalidará a disponibilidade no servidor." />
                  <Link
                    href={{
                      pathname: '/appointments/review',
                      params: {
                        serviceId: selection.service.id,
                        professionalId: selection.professional.id,
                        startAt: selectedStartAt,
                        localDate: date,
                        localTime:
                          availability?.slots.find((slot) => slot.startAt === selectedStartAt)
                            ?.localTime ?? '',
                      },
                    }}
                  >
                    Revisar e confirmar agendamento
                  </Link>
                </View>
              )}
            </View>
          )}
        </>
      )}
      <Message text={task.message} />
    </Screen>
  );
}
