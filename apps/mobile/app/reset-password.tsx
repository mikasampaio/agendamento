import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import {
  AuthHeader,
  AuthLayout,
  Button,
  Field,
  PasswordField,
  SuccessView,
} from '../src/components/ui';
import { useTask } from '../src/hooks';
import { useSession } from '../src/session';
import { color, spacing, typography } from '../src/theme';

const TOKEN_LENGTH = 64;
// Regra da API (auth.schemas.ts): mínimo de 12 caracteres; o mockup do Figma cita 8.
const MIN_PASSWORD = 12;

/** Definir nova senha (77:2) com sucesso "Senha redefinida" (78:166). */
export default function Reset() {
  const params = useLocalSearchParams<{ token?: string }>();
  const fromLink = typeof params.token === 'string' && params.token.length === TOKEN_LENGTH;
  const [token, setToken] = useState(fromLink ? (params.token as string) : '');
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const { client } = useSession();
  const task = useTask();

  if (done)
    return (
      <SuccessView
        title="Senha redefinida!"
        message="Tudo certo! Use a nova senha para entrar na sua conta."
        actionTitle="Ir para login"
        onAction={() => router.replace('/login')}
      />
    );

  return (
    <AuthLayout
      footer={
        <Button
          title={task.busy ? 'Salvando…' : 'Salvar nova senha'}
          disabled={task.busy || token.length !== TOKEN_LENGTH || password.length < MIN_PASSWORD}
          onPress={() =>
            void task.run(async () => {
              await client.publicRequest('/auth/reset-password', { token, password });
              setPassword('');
              setToken('');
              await client.logout();
              setDone(true);
            })
          }
        />
      }
    >
      <AuthHeader title="Definir nova senha" />

      <Text style={[typography.bodyMd, { color: color.text.secondary }]}>
        Crie uma nova senha para a sua conta.
      </Text>

      <View style={styles.fields}>
        {!fromLink && (
          <Field
            label="Código do e-mail"
            autoComplete="off"
            value={token}
            onChangeText={setToken}
            maxLength={TOKEN_LENGTH}
          />
        )}
        <PasswordField
          label="Nova senha"
          hint={`Mínimo de ${MIN_PASSWORD} caracteres`}
          autoComplete="new-password"
          maxLength={128}
          value={password}
          onChangeText={setPassword}
          error={task.message || undefined}
        />
      </View>
    </AuthLayout>
  );
}

const styles = { fields: { gap: spacing.lg } } as const;
