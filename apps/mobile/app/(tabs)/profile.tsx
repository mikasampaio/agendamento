import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BOTTOM_NAV_SPACE, Button, Loading, Message, Screen } from '../../src/components/ui';
import { ProfileMenu } from '../../src/features/profile';
import { useTask } from '../../src/hooks';
import { useSession } from '../../src/session';
import { color, layout, spacing, typography } from '../../src/theme';

export default function Profile() {
  const insets = useSafeAreaInsets();
  const { user, status, client, message } = useSession();
  const task = useTask();
  const redirected = useRef(false);

  // Deslogado: empilha o login (push, não `Redirect`) para o voltar nativo retornar à aba.
  // O ref evita reempilhar ao voltar; zera quando a sessão volta a ser válida. Igual em reservas.
  useFocusEffect(
    useCallback(() => {
      if (status === 'anonymous' && !redirected.current) {
        redirected.current = true;
        router.push('/login');
      }

      if (status === 'authenticated') redirected.current = false;
    }, [status]),
  );

  if (status === 'loading') return <Loading />;

  if (status === 'error')
    return (
      <Screen title="Verificar sessão">
        <Message text={message} />
        <Button title="Tentar novamente" onPress={() => void client.restore()} />
        <Button title="Sair" onPress={() => void task.run(() => client.logout())} />
      </Screen>
    );

  if (!user)
    return (
      <Screen title="Meu perfil">
        <Message text="Entre na sua conta para ver e gerenciar seu perfil." />
        <Button title="Entrar" onPress={() => router.push('/login')} />
      </Screen>
    );

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + BOTTOM_NAV_SPACE },
        ]}
      >
        <Text accessibilityRole="header" style={[typography.displaySm, styles.primary]}>
          Meu perfil
        </Text>

        <ProfileMenu
          name={user.name}
          email={user.email}
          busy={task.busy}
          onEdit={() => router.push('/profile/edit')}
          onReservas={() => router.navigate('/appointments')}
          onUnit={() => router.push('/units')}
          onLogout={() => void task.run(() => client.logout())}
        />

        <Message text={task.message} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.default },
  content: { flexGrow: 1, gap: spacing.xl, paddingHorizontal: layout.screenMargin },
  primary: { color: color.text.primary },
});
