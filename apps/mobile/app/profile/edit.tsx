import { ChevronLeft } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthLayout, Button, Field, goBack, Message } from '../../src/components/ui';
import { useTask } from '../../src/hooks';
import { maskPhone } from '../../src/lib/phone';
import { useSession } from '../../src/session';
import { color, spacing, typography } from '../../src/theme';

const BACK_ICON_SIZE = 24;
const PHONE_MAX_LENGTH = 15;

/** Editar dados pessoais (nome e telefone); mesmo layout de Login/Criar conta, botão no rodapé. */
export default function EditProfile() {
  const { user, client } = useSession();
  const task = useTask();
  const loaded = useRef<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    if (user && loaded.current !== user.id) {
      loaded.current = user.id;
      setName(user.name);
      setPhone(maskPhone(user.phone));
    }
  }, [user]);

  return (
    <AuthLayout
      footer={
        user && (
          <>
            <Message text={task.message} />
            <Button
              title={task.busy ? 'Salvando…' : 'Salvar alterações'}
              disabled={task.busy || !name || !phone}
              onPress={() =>
                void task.run(async () => {
                  await client.updateProfile(name, phone);
                  task.setMessage('Perfil atualizado.');
                })
              }
            />
          </>
        )
      }
    >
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
          Dados pessoais
        </Text>
      </View>

      <Text style={[typography.bodyMd, styles.secondary]}>
        Atualize o nome e o telefone de contato da sua conta.
      </Text>

      {user ? (
        <View style={styles.fields}>
          <Field
            label="Nome completo"
            placeholder="Como podemos te chamar?"
            autoCapitalize="words"
            maxLength={100}
            value={name}
            onChangeText={setName}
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
        </View>
      ) : (
        <Message text="Entre na sua conta para editar o perfil." />
      )}
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  primary: { color: color.text.primary },
  secondary: { color: color.text.secondary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fields: { gap: spacing.lg },
});
