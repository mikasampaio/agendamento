import { Pressable, Text, View } from 'react-native';
import { color, typography } from '../../theme';
import { styles } from './styles';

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
