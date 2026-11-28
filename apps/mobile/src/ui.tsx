import { type Href, router } from 'expo-router';
import {
  Calendar,
  ChevronLeft,
  Clock,
  Eye,
  EyeOff,
  Heart,
  House,
  Lock,
  type LucideIcon,
  Search,
  User,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  type StyleProp,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Appointment } from './appointments';
import { borderWidth, color, layout, radius, shadow, spacing, typography } from './theme';

/** Medidas fixas dos componentes no Figma (fora da escala de espaçamento). */
const ICON_MD = 18;
const ICON_LG = 20;
const ICON_NAV = 24;
const DATE_DAY_SIZE = 36;
const ICON_BUTTON_SIZE = 40;

export function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.screen}
      >
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
/**
 * Moldura de Login e Criar conta (13:25, 13:70): conteúdo rolável com teclado e a linha de troca
 * entre as duas telas no rodapé.
 */
export function AuthLayout({
  children,
  prompt,
  action,
  href,
}: {
  children: ReactNode;
  prompt: string;
  action: string;
  href: Href;
}) {
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView
      style={styles.authScreen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[
          styles.authContent,
          { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing['2xl'] },
        ]}
      >
        {children}
        <View style={styles.authSpacer} />
        <View style={styles.authFooter}>
          <Text style={[typography.bodySm, { color: color.text.secondary }]}>{prompt}</Text>
          <Pressable
            accessibilityRole="link"
            hitSlop={spacing.sm}
            onPress={() => router.replace(href)}
          >
            <Text style={[typography.labelMd, { color: color.text.brand }]}>{action}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Input (8:27): rótulo Label/SM e campo pill; `hint` é a ajuda abaixo do campo. */
export function Field({
  label,
  hint,
  ...props
}: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        style={[styles.input, styles.inputBox]}
        placeholderTextColor={color.text.muted}
        autoCapitalize="none"
        {...props}
      />
      {hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
}

/** Input Senha (11:105): cadeado e alternância de visibilidade. */
export function PasswordField({
  label = 'Senha',
  hint,
  ...props
}: Omit<TextInputProps, 'secureTextEntry'> & { label?: string; hint?: string }) {
  const [visible, setVisible] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputBox, styles.inputRow]}>
        <Lock size={ICON_LG} color={color.text.muted} />
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={hint}
          style={[styles.input, styles.inputFlex]}
          placeholderTextColor={color.text.muted}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry={!visible}
          {...props}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={visible ? 'Ocultar senha' : 'Mostrar senha'}
          hitSlop={spacing.sm}
          onPress={() => setVisible((value) => !value)}
        >
          {visible ? (
            <EyeOff size={ICON_LG} color={color.text.secondary} />
          ) : (
            <Eye size={ICON_LG} color={color.text.secondary} />
          )}
        </Pressable>
      </View>
      {hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
}

type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'destructive'
  | 'destructiveOutline'
  | 'destructiveGhost'
  | 'highlight'
  | 'inverseGhost'
  | 'accentGhost';

const buttonColors: Record<
  ButtonVariant,
  { background?: string; pressed: string; border?: string; text: string }
> = {
  primary: {
    background: color.action.primary,
    pressed: color.action.primaryPressed,
    text: color.text.onBrand,
  },
  secondary: {
    background: color.action.secondary,
    pressed: color.action.secondaryHover,
    text: color.text.inverse,
  },
  outline: { pressed: color.bg.brandSoft, border: color.border.brand, text: color.text.brand },
  ghost: { pressed: color.bg.brandSoft, text: color.text.brand },
  destructive: {
    background: color.feedback.error,
    pressed: color.feedback.errorText,
    text: color.text.onBrand,
  },
  destructiveOutline: {
    pressed: color.feedback.errorBg,
    border: color.feedback.error,
    text: color.feedback.error,
  },
  /** Ghost com texto de erro, como o "Cancelar" do Card Reserva. */
  destructiveGhost: { pressed: color.feedback.errorBg, text: color.feedback.error },
  /** Sobre o fundo verde (destaque de Minhas reservas): creme e ghost branco. */
  highlight: {
    background: color.bg.highlight,
    pressed: color.bg.brandSoft,
    text: color.text.primary,
  },
  inverseGhost: { pressed: color.action.secondary, text: color.text.inverse },
  accentGhost: { pressed: color.action.secondary, text: color.text.accent },
};

/** Button do Figma (7:78): pill, LG 56 / MD 44, ícone opcional à esquerda. */
export function Button({
  title,
  onPress,
  disabled,
  selected,
  variant = 'primary',
  size = 'lg',
  icon: Icon,
  style,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  selected?: boolean;
  variant?: ButtonVariant;
  size?: 'lg' | 'md';
  icon?: LucideIcon;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = buttonColors[variant];
  const textColor = disabled ? color.text.disabled : colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        size === 'md' ? styles.buttonMd : styles.buttonLg,
        {
          backgroundColor: disabled
            ? colors.background && color.action.disabled
            : pressed
              ? colors.pressed
              : colors.background,
        },
        colors.border && {
          borderWidth: variant === 'outline' ? borderWidth.thick : borderWidth.thin,
          borderColor: disabled ? color.border.disabled : colors.border,
        },
        style,
      ]}
    >
      {Icon && <Icon size={size === 'md' ? ICON_MD : ICON_LG} color={textColor} />}
      <Text style={[size === 'md' ? typography.labelMd : typography.labelLg, { color: textColor }]}>
        {title}
      </Text>
    </Pressable>
  );
}

export function Loading() {
  return (
    <View style={styles.screen}>
      <ActivityIndicator accessibilityLabel="Carregando" />
      <Text style={styles.message}>Verificando sessão…</Text>
    </View>
  );
}
export function Message({ text }: { text: string }) {
  return (
    <Text accessibilityLiveRegion="polite" style={styles.message}>
      {text}
    </Text>
  );
}
export function useTask() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function run(action: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setMessage('');
    try {
      await action();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível concluir.');
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return { busy, message, setMessage, run };
}

/** Chip Categoria (35:84) e Chip Horário (8:35). Só o horário tem estado indisponível. */
export function Chip({
  label,
  onPress,
  selected,
  disabled,
  variant = 'category',
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
  variant?: 'category' | 'time';
  accessibilityLabel?: string;
}) {
  const textColor = selected
    ? color.text.onBrand
    : disabled
      ? color.text.disabled
      : variant === 'time'
        ? color.text.primary
        : color.text.secondary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.chip,
        selected ? styles.chipSelected : disabled ? styles.chipDisabled : styles.chipDefault,
      ]}
    >
      {disabled && (
        <>
          <View style={[styles.chipStrike, { transform: [{ rotate: '-15deg' }] }]} />
          <View style={[styles.chipStrike, { transform: [{ rotate: '15deg' }] }]} />
        </>
      )}
      <Text
        style={[
          selected || variant === 'time' ? typography.labelMd : typography.bodySm,
          { color: textColor },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** Chip Data (26:89): dia da semana acima do dia do mês. */
export function DateChip({
  weekday,
  day,
  onPress,
  selected,
  disabled,
  accessibilityLabel,
}: {
  weekday: string;
  day: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.dateChip, selected && styles.chipSelected]}
    >
      <Text
        style={[
          typography.labelSm,
          {
            color: selected
              ? color.text.onBrand
              : disabled
                ? color.text.disabled
                : color.text.secondary,
          },
        ]}
      >
        {weekday}
      </Text>
      <View style={[styles.dateChipDay, disabled && { backgroundColor: color.action.disabled }]}>
        <Text
          style={[
            typography.labelLg,
            { color: disabled ? color.text.disabled : color.text.primary },
          ]}
        >
          {day}
        </Text>
      </View>
    </Pressable>
  );
}

/** Input Busca (11:68): campo sem borda sobre fundo muted. */
export function SearchInput(props: TextInputProps) {
  return (
    <View style={styles.search}>
      <Search size={ICON_LG} color={color.text.muted} />
      <TextInput
        accessibilityLabel={props.placeholder}
        returnKeyType="search"
        placeholderTextColor={color.text.muted}
        style={styles.searchInput}
        {...props}
      />
    </View>
  );
}

const statusBadges: Record<
  Appointment['status'],
  { label: string; background: string; text: string }
> = {
  CONFIRMED: {
    label: 'Confirmado',
    background: color.feedback.successBg,
    text: color.feedback.successText,
  },
  COMPLETED: { label: 'Concluído', background: color.bg.muted, text: color.text.secondary },
  CANCELLED: {
    label: 'Cancelado',
    background: color.feedback.errorBg,
    text: color.feedback.errorText,
  },
  NO_SHOW: {
    label: 'Não compareceu',
    background: color.feedback.warningBg,
    text: color.feedback.warningText,
  },
};

/** Badge Status (8:53). */
export function StatusBadge({ status }: { status: Appointment['status'] }) {
  const badge = statusBadges[status];

  return (
    <View style={[styles.badge, { backgroundColor: badge.background }]}>
      <Text style={[typography.labelSm, { color: badge.text }]}>{badge.label}</Text>
    </View>
  );
}

const saveSizes = {
  sm: { box: 28, icon: 14 },
  md: { box: 32, icon: 16 },
  lg: { box: 40, icon: 20 },
} as const;

/** Botão salvar (coração): sm no Card Profissional, md no Card Serviço List, lg na foto do detalhe. */
export function SaveButton({ size = 'md' }: { size?: keyof typeof saveSizes }) {
  // shortcut: estado só local, sem persistência ou API de favoritos; ligar quando "salvos" existir.
  const [saved, setSaved] = useState(false);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={saved ? 'Remover dos salvos' : 'Salvar'}
      accessibilityState={{ selected: saved }}
      hitSlop={spacing.sm}
      onPress={() => setSaved((value) => !value)}
      style={[styles.save, { width: saveSizes[size].box, height: saveSizes[size].box }]}
    >
      <Heart
        size={saveSizes[size].icon}
        color={saved ? color.action.primary : color.text.primary}
        fill={saved ? color.action.primary : 'none'}
      />
    </Pressable>
  );
}

type NavTab = 'home' | 'book' | 'appointments' | 'profile';

const navTabs: { key: NavTab; label: string; icon: LucideIcon; href?: Href }[] = [
  { key: 'home', label: 'Início', icon: House, href: '/' },
  // shortcut: Agendar ainda sem destino definido; fica desabilitada até o fluxo ser decidido.
  { key: 'book', label: 'Agendar', icon: Calendar },
  { key: 'appointments', label: 'Reservas', icon: Clock, href: '/appointments' },
  { key: 'profile', label: 'Perfil', icon: User, href: '/profile' },
];

const TAB_SIZE = 60;

/** Espaço que o conteúdo rolável reserva para não ficar sob o Bottom Nav. */
export const BOTTOM_NAV_SPACE = TAB_SIZE + spacing.sm * 2 + spacing.xl * 2;

/** Bottom Nav (11:224): pílula flutuante a 24 do rodapé (além da safe area). */
export function BottomNav({ active }: { active: NavTab }) {
  const insets = useSafeAreaInsets();

  return (
    <View accessibilityRole="tablist" style={[styles.nav, { bottom: insets.bottom + spacing.xl }]}>
      {navTabs.map(({ key, label, icon: Icon, href }) => {
        const selected = key === active;

        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected, disabled: !href }}
            disabled={!href}
            onPress={() => href && !selected && router.navigate(href)}
            style={[styles.tab, selected && styles.tabActive]}
          >
            <Icon size={ICON_NAV} color={selected ? color.text.onBrand : color.text.secondary} />
          </Pressable>
        );
      })}
    </View>
  );
}

/** Botão redondo branco de 40 com ícone (voltar e ações sobre a foto). */
export function IconButton({
  icon: Icon = ChevronLeft,
  label,
  onPress,
}: {
  icon?: LucideIcon;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={spacing.xs}
      onPress={onPress}
      style={styles.iconButton}
    >
      <Icon size={ICON_LG} color={color.text.primary} />
    </Pressable>
  );
}

/** Volta para a tela anterior ou, sem histórico (link direto), para o início. */
export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Abas com sublinhado laranja (padrão do nó 61:640). */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View accessibilityRole="tablist" style={styles.tabs}>
      {tabs.map((tab) => {
        const selected = tab.value === value;

        return (
          <Pressable
            key={tab.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(tab.value)}
            style={[styles.tabItem, selected && styles.tabItemSelected]}
          >
            <Text
              style={[
                typography.labelMd,
                { color: selected ? color.text.brand : color.text.muted },
              ]}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Segmentos (39:578): pílula bg/muted com o item escolhido em branco. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View accessibilityRole="tablist" style={styles.segmented}>
      {options.map((option) => {
        const selected = option.value === value;

        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, selected && styles.segmentSelected]}
          >
            <Text
              style={[
                typography.labelMd,
                { color: selected ? color.text.primary : color.text.secondary },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Grade de duas colunas com gap de 16; a última linha ímpar mantém a largura da coluna. */
export function Grid<T>({
  items,
  keyOf,
  render,
}: {
  items: readonly T[];
  keyOf: (item: T) => string;
  render: (item: T) => ReactNode;
}) {
  const rows: T[][] = [];

  for (let index = 0; index < items.length; index += 2) rows.push(items.slice(index, index + 2));

  return (
    <View style={styles.grid}>
      {rows.map((row) => (
        <View key={row.map(keyOf).join()} style={styles.gridRow}>
          {row.map((item) => (
            <View key={keyOf(item)} style={styles.gridCell}>
              {render(item)}
            </View>
          ))}
          {row.length === 1 && <View style={styles.gridCell} />}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flexGrow: 1,
    padding: layout.screenMargin,
    gap: spacing.lg,
    justifyContent: 'center',
    backgroundColor: color.bg.default,
  },
  title: { ...typography.h2, color: color.text.primary },
  authScreen: { flex: 1, backgroundColor: color.bg.default },
  authContent: { flexGrow: 1, gap: spacing.xl, paddingHorizontal: layout.screenMargin },
  authSpacer: { flex: 1 },
  authFooter: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xs + spacing['2xs'] },
  field: { gap: spacing.sm },
  label: { ...typography.labelSm, color: color.text.primary },
  hint: { ...typography.bodyXs, color: color.text.secondary },
  inputFlex: { flex: 1, padding: 0 },
  input: { ...typography.bodyMd, color: color.text.primary },
  inputBox: {
    borderWidth: borderWidth.thin,
    borderColor: color.border.default,
    borderRadius: radius.full,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    backgroundColor: color.bg.surface,
  },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: radius.full,
  },
  buttonLg: { paddingHorizontal: spacing.xl, paddingVertical: spacing.lg },
  buttonMd: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  chip: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
  },
  chipDefault: {
    backgroundColor: color.bg.surface,
    borderWidth: borderWidth.hairline,
    borderColor: color.border.default,
  },
  chipSelected: { backgroundColor: color.action.primary },
  chipDisabled: { backgroundColor: color.bg.muted },
  chipStrike: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    height: borderWidth.thin,
    backgroundColor: color.border.disabled,
  },
  dateChip: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: color.bg.muted,
  },
  dateChipDay: {
    width: DATE_DAY_SIZE,
    height: DATE_DAY_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    backgroundColor: color.bg.surface,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.full,
    backgroundColor: color.bg.muted,
  },
  searchInput: { ...typography.bodyMd, flex: 1, padding: 0, color: color.text.primary },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
  },
  save: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    backgroundColor: color.bg.surface,
  },
  nav: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: color.bg.surface,
    ...shadow.md,
  },
  tab: {
    width: TAB_SIZE,
    height: TAB_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    backgroundColor: color.bg.muted,
  },
  tabActive: { backgroundColor: color.action.primary },
  iconButton: {
    width: ICON_BUTTON_SIZE,
    height: ICON_BUTTON_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    backgroundColor: color.bg.surface,
  },
  tabs: {
    flexDirection: 'row',
    gap: spacing.lg + spacing.xs,
    borderBottomWidth: borderWidth.thin,
    borderBottomColor: color.border.default,
  },
  tabItem: {
    paddingBottom: spacing.sm + spacing['2xs'],
    borderBottomWidth: borderWidth.heavy,
    borderBottomColor: 'transparent',
    marginBottom: -borderWidth.thin,
  },
  tabItemSelected: { borderBottomColor: color.action.primary },
  segmented: {
    flexDirection: 'row',
    gap: spacing.xs,
    padding: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: color.bg.muted,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
  },
  segmentSelected: { backgroundColor: color.bg.surface, ...shadow.sm },
  grid: { gap: spacing.lg },
  gridRow: { flexDirection: 'row', gap: spacing.lg },
  gridCell: { flex: 1 },
  message: { ...typography.bodyMd, color: color.text.primary },
});
