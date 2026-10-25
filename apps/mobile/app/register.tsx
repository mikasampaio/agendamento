import { Link, router } from 'expo-router';
import { useState } from 'react';
import { useSession } from '../src/session';
import { Button, Field, Message, Screen, useTask } from '../src/ui';
export default function Register() {
  const { client } = useSession();
  const task = useTask();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  return (
    <Screen title="Criar conta">
      <Field
        label="Nome"
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        maxLength={100}
      />
      <Field
        label="E-mail"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
        maxLength={254}
      />
      <Field
        label="Telefone"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        autoComplete="tel"
        maxLength={25}
      />
      <Field
        label="Senha (12 a 128 caracteres)"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        maxLength={128}
      />
      <Button
        title={task.busy ? 'Criando conta…' : 'Criar conta e entrar'}
        disabled={task.busy || password.length < 12 || !name || !email || !phone}
        onPress={() =>
          void task.run(async () => {
            await client.publicRequest('/auth/register', { name, email, phone, password });
            await client.login(email, password);
            setPassword('');
            router.replace('/profile');
          })
        }
      />
      <Message text={task.message} />
      <Link href="/login">Já tenho conta</Link>
    </Screen>
  );
}
