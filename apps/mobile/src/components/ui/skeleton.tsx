import { useEffect, useRef } from 'react';
import { Animated, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import { color, radius } from '../../theme';

/** Bloco pulsante de carregamento; compõe os esqueletos que imitam cada tela. */
export function Skeleton({
  width = '100%',
  height,
  round = radius.sm,
  style,
}: {
  width?: DimensionValue;
  height: DimensionValue;
  round?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const pulse = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.5, duration: 650, useNativeDriver: true }),
      ]),
    );

    loop.start();

    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        { width, height, borderRadius: round, backgroundColor: color.border.default, opacity: pulse },
        style,
      ]}
    />
  );
}
