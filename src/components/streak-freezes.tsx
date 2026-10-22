import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import type { StreakFreezes } from '@/types/api';

// Freezes read as ice: a cool blue for the snowflakes, on the app's white cards.
const ICE = '#2F9BFF';
const ICE_SOFT = '#EAF5FF';

const glideIn = (delay: number) => FadeInDown.delay(delay).duration(700).easing(Easing.bezier(0.22, 1, 0.36, 1));
export const rupees = (paise: number) => `₹${paise / 100}`;

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const weekday = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'long', timeZone: 'UTC' });

function Snowflake({ on, size = 34 }: { on: boolean; size?: number }) {
  return (
    <View style={[styles.token, { width: size, height: size, borderRadius: size / 2 }, on ? styles.tokenOn : styles.tokenOff]}>
      <Ionicons name="snow" size={size * 0.55} color={on ? UI.bg : '#B8C7D6'} />
    </View>
  );
}

/**
 * The student's freezes: this month's free ones (refilled on the 1st), any
 * bought ones, and — once the free ones are gone — a way to buy more.
 */
export function FreezeCard({ freezes, busy, onBuy }: { freezes: StreakFreezes; busy: boolean; onBuy: () => void }) {
  const reduceMotion = useReducedMotion();
  const total = freezes.free + freezes.paid;
  const canBuy = freezes.purchaseBlockedReason === null;

  return (
    <Animated.View entering={reduceMotion ? undefined : glideIn(150)} style={styles.card}>
      <View style={styles.head}>
        <View style={styles.headIcon}>
          <Ionicons name="snow" size={20} color={ICE} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.title}>Streak Freezes</Text>
          <Text style={styles.sub}>Save your streak automatically if you miss a day</Text>
        </View>
        <View style={[styles.readyChip, total === 0 && styles.readyChipEmpty]}>
          <Text style={[styles.readyText, total === 0 && styles.readyTextEmpty]}>{total} ready</Text>
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.rowHead}>
        <Text style={styles.label}>Free this month</Text>
        <Text style={styles.hint}>Refills {shortDate(freezes.refillsOn)}</Text>
      </View>
      <View style={styles.tokens}>
        {Array.from({ length: freezes.freePerMonth }, (_, i) => (
          <Snowflake key={i} on={i < freezes.free} />
        ))}
        <Text style={styles.count}>
          {freezes.free} of {freezes.freePerMonth} left
        </Text>
      </View>

      {freezes.paid > 0 && (
        <>
          <View style={[styles.rowHead, { marginTop: 14 }]}>
            <Text style={styles.label}>Bought</Text>
            <Text style={styles.hint}>Never expire</Text>
          </View>
          <View style={styles.tokens}>
            {Array.from({ length: freezes.paid }, (_, i) => (
              <Snowflake key={i} on size={28} />
            ))}
          </View>
        </>
      )}

      {canBuy ? (
        <Pressable
          onPress={onBuy}
          disabled={busy}
          sound="click"
          style={({ pressed }) => [styles.buyBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`Get a streak freeze for ${rupees(freezes.pricePaise)}`}>
          {busy ? (
            <ActivityIndicator color={UI.bg} />
          ) : (
            <>
              <Ionicons name="add-circle" size={18} color={UI.bg} />
              <Text style={styles.buyText}>Get a streak freeze</Text>
              <View style={styles.pricePill}>
                <Text style={styles.priceText}>{rupees(freezes.pricePaise)}</Text>
              </View>
            </>
          )}
        </Pressable>
      ) : (
        <View style={styles.note}>
          <Ionicons name="information-circle" size={15} color={UI.greyLight} />
          <Text style={styles.noteText}>
            {freezes.free > 0
              ? `Need more? Once your free ones are used you can get extra for ${rupees(freezes.pricePaise)} each.`
              : freezes.purchaseBlockedReason}
          </Text>
        </View>
      )}
    </Animated.View>
  );
}

/** Shown when yesterday's miss just broke a streak: buy a freeze to bring it back. */
export function RestoreCard({
  restore,
  pricePaise,
  busy,
  onRestore,
}: {
  restore: { lostStreak: number; missedDay: string };
  pricePaise: number;
  busy: boolean;
  onRestore: () => void;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <Animated.View entering={reduceMotion ? undefined : glideIn(0)} style={[styles.card, styles.restoreCard]}>
      <View style={styles.head}>
        <View style={[styles.headIcon, styles.restoreIcon]}>
          <Ionicons name="flame" size={22} color={UI.greyLight} />
          <View style={styles.restoreBadge}>
            <Ionicons name="snow" size={11} color={UI.bg} />
          </View>
        </View>
        <View style={styles.flex}>
          <Text style={styles.title}>Your {restore.lostStreak}-day streak broke</Text>
          <Text style={styles.sub}>
            You missed {weekday(restore.missedDay)}. Use a streak freeze to bring it back — only today.
          </Text>
        </View>
      </View>
      <Pressable
        onPress={onRestore}
        disabled={busy}
        sound="click"
        style={({ pressed }) => [styles.buyBtn, styles.restoreBtn, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`Restore your ${restore.lostStreak} day streak for ${rupees(pricePaise)}`}>
        {busy ? (
          <ActivityIndicator color={UI.bg} />
        ) : (
          <>
            <Ionicons name="refresh" size={17} color={UI.bg} />
            <Text style={styles.buyText}>Restore streak</Text>
            <View style={styles.pricePill}>
              <Text style={styles.priceText}>{rupees(pricePaise)}</Text>
            </View>
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    backgroundColor: UI.bg,
    borderRadius: UI.radius,
    borderWidth: 1,
    borderColor: UI.border,
    padding: 16,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headIcon: { width: 44, height: 44, borderRadius: UI.radius, backgroundColor: ICE_SOFT, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '800', color: UI.text },
  sub: { fontSize: 12, color: UI.grey, marginTop: 2, fontWeight: '500', lineHeight: 17 },
  readyChip: { backgroundColor: ICE_SOFT, borderRadius: UI.radius, paddingVertical: 4, paddingHorizontal: 9 },
  readyChipEmpty: { backgroundColor: UI.subtle },
  readyText: { fontSize: 12, fontWeight: '800', color: ICE },
  readyTextEmpty: { color: UI.greyLight },
  divider: { height: 1, backgroundColor: UI.border, marginVertical: 14 },

  rowHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  label: { fontSize: 11.5, fontWeight: '800', color: UI.grey, letterSpacing: 0.5, textTransform: 'uppercase' },
  hint: { fontSize: 12, color: UI.greyLight, fontWeight: '600' },
  tokens: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  token: { alignItems: 'center', justifyContent: 'center' },
  tokenOn: { backgroundColor: ICE },
  tokenOff: { backgroundColor: UI.bg, borderWidth: 1.5, borderColor: '#D5E1EC', borderStyle: 'dashed' },
  count: { marginLeft: 4, fontSize: 13, fontWeight: '700', color: UI.text },

  buyBtn: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: UI.accent,
    borderRadius: UI.radius,
    paddingVertical: 13,
    minHeight: 48,
  },
  buyText: { fontSize: 14.5, fontWeight: '800', color: UI.bg },
  pricePill: { backgroundColor: 'rgba(255,255,255,0.22)', borderRadius: UI.radius, paddingVertical: 2, paddingHorizontal: 8 },
  priceText: { fontSize: 13, fontWeight: '900', color: UI.bg },
  pressed: { opacity: 0.85 },
  note: { flexDirection: 'row', gap: 6, marginTop: 14, alignItems: 'flex-start' },
  noteText: { flex: 1, fontSize: 12, color: UI.grey, lineHeight: 17 },

  restoreCard: { borderColor: UI.accent, borderWidth: 1.5 },
  restoreIcon: { backgroundColor: UI.subtle },
  restoreBadge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: ICE,
    borderWidth: 2,
    borderColor: UI.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restoreBtn: { marginTop: 14 },
});
