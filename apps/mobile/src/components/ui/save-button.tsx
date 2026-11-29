import { Heart } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { color, spacing } from '../../theme';
import { styles } from './styles';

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
