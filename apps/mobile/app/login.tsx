import { Redirect, router, Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSession } from '../src/session';
import { color, spacing, typography } from '../src/theme';
import {
  AuthLayout,
  Button,
  Field,
  goBack,
  Loading,
  Message,
  PasswordField,
  useTask,
} from '../src/ui';

/** Login (13:25). Volta para a tela que pediu o login (ex.: confirmar reserva) ou para o início. */
export default function Login() {
  const { client, status, message: sessionMessage } = useSession();
  const task = useTask();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (status === 'loading' && !task.busy) return <Loading />;

  if (status === 'authenticated' && !task.busy) return <Redirect href="/" />;

  return (
    <AuthLayout prompt="Ainda não tem conta?" action="Criar conta" href="/register">
      <Stack.Screen options={{ headerShown: false }} />

      <Text accessibilityRole="header" style={[typography.displayLogo, styles.logo]}>
        BARBR
      </Text>

      <View style={styles.heading}>
        <Text style={[typography.h2, styles.primary]}>Que bom te ver!</Text>
        <Text style={[typography.bodyMd, styles.secondary]}>
          Entre para acompanhar e gerenciar seus agendamentos.
        </Text>
      </View>

      <View style={styles.fields}>
        <Field
          label="E-mail"
          placeholder="seu@email.com"
          keyboardType="email-address"
          autoComplete="email"
          maxLength={254}
          value={email}
          onChangeText={setEmail}
        />
        <PasswordField
          autoComplete="current-password"
          maxLength={128}
          value={password}
          onChangeText={setPassword}
        />
      </View>

      <Pressable
        accessibilityRole="link"
        hitSlop={spacing.sm}
        onPress={() => router.push('/forgot-password')}
        style={styles.forgot}
      >
        <Text style={[typography.labelMd, styles.brand]}>Esqueci minha senha</Text>
      </Pressable>

      <Button
        title={task.busy ? 'Entrando…' : 'Entrar'}
        disabled={task.busy || !email || !password}
        onPress={() =>
          void task.run(async () => {
            await client.login(email, password);

            setPassword('');
            goBack();
          })
        }
      />

      <Message text={task.message || sessionMessage} />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  primary: { color: color.text.primary },
  secondary: { color: color.text.secondary },
  brand: { color: color.text.brand },
  logo: { alignSelf: 'center', color: color.text.brand },
  heading: { gap: spacing.sm },
  fields: { gap: spacing.lg },
  forgot: { alignSelf: 'flex-end' },
});
