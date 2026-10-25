import { Link, Redirect } from 'expo-router';
import { useState } from 'react';
import { useSession } from '../src/session';
import { Button, Field, Loading, Message, Screen, useTask } from '../src/ui';
export default function Login() {
  const { client, status, message: sessionMessage } = useSession();
  const task = useTask();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  if (status === 'loading' && !task.busy) return <Loading />;
  if (status === 'authenticated') return <Redirect href="/" />;
  return (
    <Screen title="Entrar">
      <Link href="/">Consultar catálogo sem entrar</Link>
      <Field
        label="E-mail"
        keyboardType="email-address"
        autoComplete="email"
        maxLength={254}
        value={email}
        onChangeText={setEmail}
      />
      <Field
        label="Senha"
        secureTextEntry
        autoComplete="current-password"
        maxLength={128}
        value={password}
        onChangeText={setPassword}
      />
      <Button
        title={task.busy ? 'Entrando…' : 'Entrar'}
        disabled={task.busy || !email || !password}
        onPress={() =>
          void task.run(async () => {
            await client.login(email, password);
            setPassword('');
          })
        }
      />
      <Message text={task.message || sessionMessage} />
      <Link href="/register">Criar conta</Link>
      <Link href="/forgot-password">Esqueci minha senha</Link>
    </Screen>
  );
}
