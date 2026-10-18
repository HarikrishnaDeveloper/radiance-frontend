import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { Text as RNText, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { HT } from '@/components/home/home-theme';
import { PageHeader } from '@/components/home/PageHeader';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { playSound, setSoundsEnabled, useSoundsEnabled } from '@/lib/sounds';
import { setTextSize, TEXT_SIZES, useTextSize } from '@/lib/text-size';

// Profile → Settings: text size, sound effects and app info.
export default function SettingsScreen() {
  const textSize = useTextSize();
  const soundsOn = useSoundsEnabled();

  return (
    <View style={styles.screen}>
      <PageHeader title="Settings" />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {/* ── Display ── */}
        <Text style={styles.sectionTitle}>Display</Text>
        <View style={styles.card}>
          <View style={styles.rowHead}>
            <View style={styles.icon}>
              <Ionicons name="text-outline" size={18} color={HT.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Text size</Text>
              <Text style={styles.sub}>Applies to text across the app</Text>
            </View>
          </View>

          <View style={styles.sizes} accessibilityRole="radiogroup">
            {TEXT_SIZES.map((size) => {
              const active = size === textSize;
              return (
                <Pressable
                  key={size}
                  onPress={() => setTextSize(size)}
                  style={[styles.size, active && styles.sizeActive]}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={`Text size ${size}${size === 14 ? ', default' : ''}`}>
                  {/* Each "Aa" is drawn at its own size, independent of the setting. */}
                  <Aa size={size} active={active} />
                  <Text style={[styles.sizeLabel, active && styles.sizeLabelActive]}>{size}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.preview}>
            <Text style={styles.previewEyebrow}>Preview</Text>
            <Text style={styles.previewTitle}>Which Article of the Constitution deals with the Finance Commission?</Text>
            <Text style={styles.previewBody}>Explanations, options and every other piece of text will use this size.</Text>
          </View>
          {textSize !== 14 && (
            <Pressable onPress={() => setTextSize(14)} hitSlop={8} style={styles.reset} accessibilityRole="button">
              <Text style={styles.resetText}>Reset to default (14)</Text>
            </Pressable>
          )}
        </View>

        {/* ── Sound ── */}
        <Text style={styles.sectionTitle}>Sound</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.icon}>
              <Ionicons name={soundsOn ? 'volume-high-outline' : 'volume-mute-outline'} size={18} color={HT.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Sound effects</Text>
              <Text style={styles.sub}>Answers, results and alerts</Text>
            </View>
            <Switch
              value={soundsOn}
              onValueChange={(on) => {
                setSoundsEnabled(on);
                // A quick preview so turning sounds on is audible straight away.
                if (on) playSound('correct');
              }}
              trackColor={{ true: HT.primary, false: HT.hairline }}
              thumbColor={HT.surface}
              ios_backgroundColor={HT.hairline}
              accessibilityLabel="Sound effects"
            />
          </View>
        </View>

        {/* ── About ── */}
        <Text style={styles.sectionTitle}>About</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.icon}>
              <Ionicons name="information-circle-outline" size={18} color={HT.primary} />
            </View>
            <Text style={[styles.label, { flex: 1 }]}>Version</Text>
            <Text style={styles.value}>{Constants.expoConfig?.version ?? '—'}</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

// The size sample on each option. React Native's own Text, so it shows the
// option's true size rather than being scaled by the current setting.
function Aa({ size, active }: { size: number; active: boolean }) {
  return (
    <RNText allowFontScaling={false} style={{ fontSize: size + 4, fontWeight: '700', color: active ? HT.primary : HT.ink }}>
      Aa
    </RNText>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: HT.bg },
  body: { padding: 20, paddingBottom: 40 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: HT.muted, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8, marginTop: 8 },
  card: { borderWidth: 1, borderColor: HT.hairline, borderRadius: HT.radius, padding: 14, marginBottom: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 36, height: 36, borderRadius: HT.radius, backgroundColor: HT.primarySoft, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 14.5, fontWeight: '600', color: HT.ink },
  sub: { fontSize: 12, color: HT.muted, marginTop: 2 },
  value: { fontSize: 14, color: HT.muted, fontVariant: ['tabular-nums'] },

  sizes: { flexDirection: 'row', gap: 8, marginTop: 14 },
  size: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    paddingTop: 10,
    paddingBottom: 8,
    borderWidth: 1,
    borderColor: HT.hairline,
    borderRadius: HT.radius,
    minHeight: 72,
  },
  sizeActive: { borderColor: HT.primary, backgroundColor: HT.primarySoft },
  sizeLabel: { fontSize: 12, color: HT.muted, fontVariant: ['tabular-nums'] },
  sizeLabelActive: { color: HT.primary, fontWeight: '700' },

  preview: { marginTop: 14, padding: 14, borderRadius: HT.radius, backgroundColor: HT.subtle },
  previewEyebrow: { fontSize: 11, fontWeight: '700', color: HT.muted, textTransform: 'uppercase', letterSpacing: 0.6 },
  previewTitle: { fontSize: 15, fontWeight: '600', color: HT.ink, marginTop: 6, lineHeight: 21 },
  previewBody: { fontSize: 13, color: HT.muted, marginTop: 6, lineHeight: 19 },
  reset: { alignSelf: 'flex-start', marginTop: 12 },
  resetText: { fontSize: 13, fontWeight: '600', color: HT.primary },
});
