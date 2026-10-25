import { Link, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useSession } from '../src/session';
import { Button, Field, Message, Screen, useTask } from '../src/ui';
export default function Reset() {
  const params = useLocalSearchParams<{ token?: string }>();
  const [token, setToken] = useState(typeof params.token === 'string' ? params.token : '');
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const { client } = useSession();
  const task = useTask();
  return (
    <Screen title="Redefinir senha">
      {!done && (
        <>
          <Field
            label="Código do e-mail"
            autoComplete="off"
            value={token}
            onChangeText={setToken}
            maxLength={64}
          />
          <Field
            label="Nova senha (12 a 128 caracteres)"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="new-password"
            maxLength={128}
          />
          <Button
            title={task.busy ? 'Salvando…' : 'Salvar nova senha'}
            disabled={task.busy || token.length !== 64 || password.length < 12}
            onPress={() =>
              void task.run(async () => {
                const result = await client.publicRequest<{ message: string }>(
                  '/auth/reset-password',
                  { token, password },
                );
                setPassword('');
                setToken('');
                setDone(true);
                await client.logout();
                task.setMessage(result.message);
              })
            }
          />
        </>
      )}
      <Message text={task.message} />
      <Link href="/login">Ir para login</Link>
    </Screen>
  );
}
