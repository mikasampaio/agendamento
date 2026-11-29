import { Search } from 'lucide-react-native';
import { TextInput, type TextInputProps, View } from 'react-native';
import { color } from '../../theme';
import { styles } from './styles';

const ICON_LG = 20;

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
