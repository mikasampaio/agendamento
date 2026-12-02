import { ChevronLeft } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthLayout, Button, Field, goBack, Message, PasswordField } from '../src/components/ui';
import { useTask } from '../src/hooks';
import { maskPhone } from '../src/lib/phone';
import { useSession } from '../src/session';
import { color, spacing, typography } from '../src/theme';

const BACK_ICON_SIZE = 24;
// Regra da API (`auth.schemas.ts`), alinhada ao Figma.
const MIN_PASSWORD = 8;
// "(16) 99999-9999": DDD + 9 dígitos já mascarados.
const PHONE_MAX_LENGTH = 15;

/** Criar conta (13:70): cadastro público sempre como cliente; entra logo em seguida. */
export default function Register() {
  const { client } = useSession();
  const task = useTask();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');

  return (
    <AuthLayout prompt="Já tem conta?" action="Entrar" href="/login">
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Voltar"
          hitSlop={spacing.md}
          onPress={goBack}
        >
          <ChevronLeft size={BACK_ICON_SIZE} color={color.text.primary} />
        </Pressable>
        <Text accessibilityRole="header" style={[typography.h2, styles.primary]}>
          Criar conta
        </Text>
      </View>

      <Text style={[typography.bodyMd, styles.secondary]}>
        Leva menos de um minuto — e seu próximo corte já pode ser agendado.
      </Text>

      <View style={styles.fields}>
        <Field
          label="Nome completo"
          placeholder="Como podemos te chamar?"
          autoCapitalize="words"
          autoComplete="name"
          maxLength={100}
          value={name}
          onChangeText={setName}
        />
        <Field
          label="E-mail"
          placeholder="seu@email.com"
          keyboardType="email-address"
          autoComplete="email"
          maxLength={254}
          value={email}
          onChangeText={setEmail}
        />
        <Field
          label="Celular"
          placeholder="(16) 99999-9999"
          keyboardType="phone-pad"
          autoComplete="tel"
          maxLength={PHONE_MAX_LENGTH}
          value={phone}
          onChangeText={(text) => setPhone(maskPhone(text))}
        />
        <PasswordField
          hint={`Mínimo de ${MIN_PASSWORD} caracteres`}
          autoComplete="new-password"
          maxLength={128}
          value={password}
          onChangeText={setPassword}
        />
      </View>

      <Button
        title={task.busy ? 'Criando conta…' : 'Criar conta'}
        disabled={task.busy || password.length < MIN_PASSWORD || !name || !email || !phone}
        onPress={() =>
          void task.run(async () => {
            await client.publicRequest('/auth/register', { name, email, phone, password });
            await client.login(email, password);

            setPassword('');
            goBack();
          })
        }
      />

      <Message text={task.message} />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  primary: { color: color.text.primary },
  secondary: { color: color.text.secondary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fields: { gap: spacing.lg },
});
