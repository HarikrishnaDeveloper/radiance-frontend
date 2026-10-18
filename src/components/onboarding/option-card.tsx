import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { COLORS } from '@/components/login/colors';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import type { Choice } from '@/constants/onboarding';

type Props = {
  choice: Choice;
  selected: boolean;
  onPress: () => void;
  scale?: number;
};

// One answer on an onboarding question: icon, label, optional subtitle and a
// radio dot. Violet border + soft fill when chosen.
export function OptionCard({ choice, selected, onPress, scale = 1 }: Props) {
  return (
    <Pressable
      onPress={onPress}
      sound="click"
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => [styles.card, { paddingVertical: 13 * scale }, selected && styles.selected, pressed && styles.pressed]}>
      {choice.icon && (
        <View style={[styles.iconWrap, selected && styles.iconWrapSelected]}>
          <Ionicons name={choice.icon} size={18 * scale} color={selected ? COLORS.white : COLORS.purple} />
        </View>
      )}
      <View style={styles.textCol}>
        <Text style={[styles.label, { fontSize: 15 * scale }, selected && styles.labelSelected]}>{choice.label}</Text>
        {choice.subtitle && <Text style={[styles.subtitle, { fontSize: 12.5 * scale }]}>{choice.subtitle}</Text>}
      </View>
      <View style={[styles.radio, selected && styles.radioSelected]}>{selected && <View style={styles.radioDot} />}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: COLORS.grayBorder,
    borderRadius: 12,
    backgroundColor: COLORS.white,
  },
  selected: { borderColor: COLORS.purple, backgroundColor: COLORS.purpleSoft },
  pressed: { opacity: 0.85 },
  iconWrap: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.purpleSoft, alignItems: 'center', justifyContent: 'center' },
  iconWrapSelected: { backgroundColor: COLORS.purple },
  textCol: { flex: 1 },
  label: { fontWeight: '600', color: COLORS.navy },
  labelSelected: { color: COLORS.purple },
  subtitle: { color: COLORS.gray, marginTop: 2 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: COLORS.grayBorder, alignItems: 'center', justifyContent: 'center' },
  radioSelected: { borderColor: COLORS.purple },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.purple },
});
