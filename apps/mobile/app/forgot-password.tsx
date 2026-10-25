import { Link } from 'expo-router';
import { useState } from 'react';
import { useSession } from '../src/session';
import { Button, Field, Message, Screen, useTask } from '../src/ui';
export default function Forgot() {
  const { client } = useSession();
  const task = useTask();
  const [email, setEmail] = useState('');
  return (
    <Screen title="Recuperar senha">
      <Field
        label="E-mail"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
        maxLength={254}
      />
      <Button
        title={task.busy ? 'Enviando…' : 'Enviar instruções'}
        disabled={task.busy || !email}
        onPress={() =>
          void task.run(async () => {
            const result = await client.publicRequest<{ message: string }>(
              '/auth/forgot-password',
              { email },
            );
            task.setMessage(result.message);
          })
        }
      />
      <Message text={task.message} />
      <Link href="/reset-password">Já recebi o código</Link>
      <Link href="/login">Voltar ao login</Link>
    </Screen>
  );
}
