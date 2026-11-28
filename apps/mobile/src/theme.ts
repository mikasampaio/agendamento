import type { TextStyle, ViewStyle } from 'react-native';

/** Tokens do Style Guide do Figma (nó 0:1). Telas usam só os semânticos de `color`. */
const palette = {
  orange100: '#FFF3E8',
  orange500: '#F87102',
  orange600: '#D96200',
  orange700: '#B04F00',
  green100: '#E3F2EE',
  green500: '#0A7A63',
  green600: '#026451',
  green700: '#024F40',
  cream200: '#FEF999',
  neutral0: '#FFFFFF',
  neutral50: '#FAF8F3',
  neutral100: '#F3F0E9',
  neutral200: '#E6E1D6',
  neutral300: '#CFC9BB',
  neutral400: '#A8A295',
  neutral600: '#5A564C',
  neutral900: '#1A1916',
  red100: '#FCE8EB',
  red500: '#D7263D',
  red600: '#B01E31',
  amber100: '#FFF4D6',
  amber500: '#E8A000',
  amber600: '#C08300',
} as const;

export const color = {
  bg: {
    default: palette.neutral50,
    surface: palette.neutral0,
    muted: palette.neutral100,
    brand: palette.orange500,
    brandSoft: palette.orange100,
    inverse: palette.green700,
    highlight: palette.cream200,
  },
  text: {
    primary: palette.neutral900,
    secondary: palette.neutral600,
    muted: palette.neutral400,
    inverse: palette.neutral0,
    brand: palette.orange600,
    onBrand: palette.neutral0,
    accent: palette.cream200,
    disabled: palette.neutral400,
  },
  border: {
    default: palette.neutral200,
    strong: palette.neutral300,
    brand: palette.orange500,
    disabled: palette.neutral300,
  },
  action: {
    primary: palette.orange500,
    primaryHover: palette.orange600,
    primaryPressed: palette.orange700,
    secondary: palette.green600,
    secondaryHover: palette.green700,
    disabled: palette.neutral200,
  },
  feedback: {
    success: palette.green500,
    successBg: palette.green100,
    error: palette.red500,
    errorBg: palette.red100,
    warning: palette.amber500,
    warningBg: palette.amber100,
    /** Texto sobre os fundos de feedback (Badge Status). */
    successText: palette.green700,
    errorText: palette.red600,
    warningText: palette.amber600,
  },
} as const;

export const spacing = {
  '2xs': 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,
  '3xl': 40,
  '4xl': 48,
  '5xl': 64,
} as const;

export const borderWidth = { hairline: 0.5, thin: 1, thick: 1.5, heavy: 2 } as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, '2xl': 32, full: 999 } as const;

/** Grid mobile: frame de 390 com margem lateral de 20. */
export const layout = { screenMargin: 20 } as const;

/** Effect styles do Figma; `boxShadow` funciona na nova arquitetura (padrão no Expo 55). */
export const shadow = {
  sm: { boxShadow: '0px 1px 2px 0px #1A19160F' },
  md: { boxShadow: '0px 4px 12px 0px #1A191614' },
  lg: { boxShadow: '0px 12px 32px -4px #1A19161F' },
} as const satisfies Record<string, ViewStyle>;

/** Um nome de família por peso: o Android ignora `fontWeight` em fontes carregadas. */
export const fontFamily = {
  display: 'TitanOne_400Regular',
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
} as const;

const text = (family: string, fontSize: number, lineHeight: number, letterSpacing = 0) =>
  ({ fontFamily: family, fontSize, lineHeight, letterSpacing }) satisfies TextStyle;

export const typography = {
  displayXl: text(fontFamily.display, 56, 60),
  displayLg: text(fontFamily.display, 40, 44),
  displayMd: text(fontFamily.display, 32, 36),
  displaySm: text(fontFamily.display, 24, 28),
  displayXs: text(fontFamily.display, 18, 28),
  h1: text(fontFamily.bold, 32, 40),
  h2: text(fontFamily.bold, 24, 32, -0.25),
  h3: text(fontFamily.bold, 20, 28),
  h4: text(fontFamily.semibold, 18, 24),
  bodyLg: text(fontFamily.regular, 18, 28),
  bodyMd: text(fontFamily.regular, 16, 24),
  bodySm: text(fontFamily.regular, 14, 20),
  bodyXs: text(fontFamily.regular, 12, 18),
  labelLg: text(fontFamily.semibold, 16, 24),
  labelMd: text(fontFamily.medium, 14, 20),
  labelSm: text(fontFamily.semibold, 12, 16, 0.2),
  /** Título do hero da Home (Titan One 20/23), fora da escala do Style Guide. */
  displayHero: text(fontFamily.display, 20, 23),
  /** Preço em destaque do Card Reserva (Titan One 16/20), fora da escala do Style Guide. */
  displayPrice: text(fontFamily.display, 16, 20),
  /** Horário do destaque de Minhas reservas (Titan One 34/37), fora da escala do Style Guide. */
  displayTime: text(fontFamily.display, 34, 37),
  /** Marca "BARBR" do Login (Titan One 28), fora da escala do Style Guide. */
  displayLogo: text(fontFamily.display, 28, 32),
} as const;
