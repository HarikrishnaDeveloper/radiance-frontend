import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Switch, View } from 'react-native';

import { COLORS } from '@/components/login/colors';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { GOAL_META, GOAL_ORDER } from '@/constants/study-goals';
import type { StudyGoalType } from '@/types/api';

export type GoalDraft = Record<StudyGoalType, { enabled: boolean; target: number }>;

type Props = {
  draft: GoalDraft;
  limits: Record<StudyGoalType, { min: number; max: number }>;
  editing: boolean;
  onChange: (type: StudyGoalType, change: Partial<GoalDraft[StudyGoalType]>) => void;
  scale?: number;
};

// The suggested daily goals. Read-only shows just the switched-on goals; in
// edit mode every goal gets an on/off switch and a −/+ stepper.
export function GoalsEditor({ draft, limits, editing, onChange, scale = 1 }: Props) {
  const types = editing ? GOAL_ORDER : GOAL_ORDER.filter((t) => draft[t].enabled);

  return (
    <View style={{ gap: 10 }}>
      {types.map((type) => {
        const meta = GOAL_META[type];
        const { enabled, target } = draft[type];
        const { min, max } = limits[type];
        const fixed = min === max;
        return (
          <View key={type} style={[styles.card, enabled && editing && styles.cardOn, !enabled && styles.cardOff]}>
            <View style={styles.row}>
              <View style={styles.icon}>
                <Ionicons name={meta.icon} size={18 * scale} color={COLORS.purple} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { fontSize: 15 * scale }]}>{meta.title(target)}</Text>
                <Text style={[styles.desc, { fontSize: 12.5 * scale }]}>{meta.description}</Text>
              </View>
              {editing && (
                <Switch
                  value={enabled}
                  onValueChange={(v) => onChange(type, { enabled: v })}
                  trackColor={{ true: COLORS.purple, false: COLORS.grayBorder }}
                  thumbColor={COLORS.white}
                  accessibilityLabel={`${meta.label} goal`}
                />
              )}
            </View>

            {editing && enabled && !fixed && (
              <View style={styles.stepper}>
                <StepButton icon="remove" disabled={target <= min} onPress={() => onChange(type, { target: Math.max(min, target - meta.step) })} />
                <Text style={[styles.count, { fontSize: 15 * scale }]}>{meta.unit(target)}</Text>
                <StepButton icon="add" disabled={target >= max} onPress={() => onChange(type, { target: Math.min(max, target + meta.step) })} />
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

function StepButton({ icon, disabled, onPress }: { icon: 'add' | 'remove'; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={icon === 'add' ? 'Increase' : 'Decrease'}
      style={({ pressed }) => [styles.stepBtn, disabled && { opacity: 0.35 }, pressed && { backgroundColor: COLORS.purpleSoft }]}>
      <Ionicons name={icon} size={18} color={COLORS.purple} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1.5, borderColor: COLORS.grayBorder, borderRadius: 12, padding: 14, backgroundColor: COLORS.white },
  cardOn: { borderColor: COLORS.purple },
  cardOff: { opacity: 0.6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.purpleSoft, alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '600', color: COLORS.navy },
  desc: { color: COLORS.gray, marginTop: 2 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingLeft: 48 },
  stepBtn: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: COLORS.grayBorder, alignItems: 'center', justifyContent: 'center' },
  count: { fontWeight: '700', color: COLORS.navy },
});
