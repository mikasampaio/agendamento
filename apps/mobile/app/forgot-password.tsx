import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { AuthHeader, AuthLayout, Button, Field, SuccessView } from '../src/components/ui';
import { useTask } from '../src/hooks';
import { useSession } from '../src/session';
import { color, typography } from '../src/theme';

/** Recuperar senha (74:829) com estado de erro e sucesso "E-mail enviado" (78:120). */
export default function Forgot() {
  const { client } = useSession();
  const task = useTask();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  if (sent)
    return (
      <SuccessView
        title="E-mail enviado!"
        message="Enviamos um link de recuperação para o seu e-mail. Verifique a caixa de entrada."
        actionTitle="Voltar ao login"
        onAction={() => router.replace('/login')}
      />
    );

  return (
    <AuthLayout
      footer={
        <Button
          title={task.busy ? 'Enviando…' : 'Enviar instruções'}
          disabled={task.busy || !email}
          onPress={() =>
            void task.run(async () => {
              await client.publicRequest('/auth/forgot-password', { email });
              setSent(true);
            })
          }
        />
      }
    >
      <AuthHeader title="Recuperar senha" />

      <Text style={[typography.bodyMd, { color: color.text.secondary }]}>
        Informe seu e-mail para realizar a recuperação de senha.
      </Text>

      <Field
        label="E-mail"
        placeholder="seu@email.com"
        keyboardType="email-address"
        autoComplete="email"
        maxLength={254}
        value={email}
        onChangeText={setEmail}
        error={task.message || undefined}
      />
    </AuthLayout>
  );
}
