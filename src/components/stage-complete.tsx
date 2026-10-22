import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  ZoomIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BlinkingMascot } from '@/components/mascot/blinking-mascot';
import { ProgressRing } from '@/components/progress-ring';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { COLORS } from '@/constants/colors';
import { UI } from '@/constants/ui';
import { playSound } from '@/lib/sounds';
import type { StageSubmitResponse } from '@/types/api';

// The celebration plays out on a timeline (ms after the screen opens): the
// hero and Di pop in, the stars land one by one with a rising ding each, then
// the fanfare plays and the reward cards bounce up.
const STAR_START = 650;
const STAR_GAP = 420;
const finaleAt = (stars: number) => STAR_START + Math.max(stars, 1) * STAR_GAP + 120;

const HERO_COLORS = ['#9B2CFF', COLORS.purple, '#5A02C2'] as const;
const CONFETTI_COLORS = ['#FFFFFF', '#F3E9FF', '#D9B8FF', '#B26BFF', '#FFE27A'];

const TITLES = ['Nice try!', 'Stage cleared!', 'Great job!', 'Perfect!'];
const SUBTITLES = [
  'Every attempt makes you sharper.',
  'You earned a star. Keep it up!',
  'So close to perfect!',
  'Flawless. Di is so proud of you!',
];

function formatElapsed(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

// Counts from 0 up to `target`, easing out, after `delay` ms.
function useCountUp(target: number, delay: number, skip: boolean, duration = 900) {
  const [value, setValue] = useState(skip ? target : 0);
  useEffect(() => {
    if (skip) return;
    const start = Date.now() + delay;
    let frame = 0;
    const tick = () => {
      const p = Math.min(1, Math.max(0, (Date.now() - start) / duration));
      setValue(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, delay, skip, duration]);
  return value;
}

type Props = {
  result: StageSubmitResponse;
  stageNumber: number;
  categoryId: number;
  categoryName: string;
  stageId: number;
  elapsedSeconds: number;
  /** Current day streak, shown when it's worth celebrating. */
  streak: number | null;
  bottomInset: number;
};

export function StageComplete({ result, stageNumber, categoryId, categoryName, stageId, elapsedSeconds, streak, bottomInset }: Props) {
  const reduceMotion = useReducedMotion();
  const stars = Math.max(0, Math.min(3, result.starsEarned));
  const wrong = result.completedQuestions - result.correctAnswers;
  const finale = finaleAt(stars);
  const [unlocked, setUnlocked] = useState(reduceMotion);
  const [cheering, setCheering] = useState(true);

  const accuracy = useCountUp(result.accuracy, 350, reduceMotion);
  const correct = useCountUp(result.correctAnswers, 350, reduceMotion);

  // Sounds and the little state changes follow the same timeline as the visuals.
  useEffect(() => {
    const timers = [
      ...Array.from({ length: stars }, (_, i) =>
        setTimeout(() => playSound(`star${i + 1}` as 'star1' | 'star2' | 'star3'), STAR_START + i * STAR_GAP),
      ),
      setTimeout(() => playSound(stars > 0 ? 'fanfare' : 'success'), finale),
      setTimeout(() => setUnlocked(true), finale + 450),
      setTimeout(() => setCheering(false), finale + 200),
    ];
    return () => timers.forEach(clearTimeout);
  }, [stars, finale]);

  const cardDelay = (n: number) => (reduceMotion ? 0 : finale - 100 + n * 140);

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16 }}>
        <LinearGradient colors={HERO_COLORS} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <Sparkles />
          {!reduceMotion && <Confetti delay={finale - 150} />}
          <SafeAreaView edges={['top']} style={styles.heroInner}>
            <Animated.View entering={FadeInDown.duration(350)} style={styles.stagePill}>
              <Text style={styles.stagePillText}>
                Stage {stageNumber} · {categoryName}
              </Text>
            </Animated.View>

            <Animated.View entering={ZoomIn.delay(80).springify().damping(10)} style={styles.mascot}>
              <View style={styles.mascotHalo} />
              <BlinkingMascot size={92} talking={cheering} />
            </Animated.View>

            <View style={styles.starRow}>
              {[0, 1, 2].map((i) => (
                <BigStar key={i} index={i} earned={i < stars} skip={reduceMotion} />
              ))}
            </View>

            <Animated.Text entering={ZoomIn.delay(STAR_START - 200).springify().damping(11)} style={styles.title}>
              {TITLES[stars]}
            </Animated.Text>
            <Animated.Text entering={FadeIn.delay(STAR_START).duration(400)} style={styles.subtitle}>
              {SUBTITLES[stars]}
            </Animated.Text>
          </SafeAreaView>
        </LinearGradient>

        <View style={styles.body}>
          <Animated.View entering={FadeInDown.delay(250).springify().damping(14)} style={[styles.card, styles.scoreCard]}>
            <ProgressRing percent={accuracy} size={104} strokeWidth={11} color={COLORS.purple} trackColor={COLORS.purpleSoft}>
              <Text style={styles.ringValue}>{accuracy}%</Text>
              <Text style={styles.ringLabel}>accuracy</Text>
            </ProgressRing>
            <View style={styles.scoreSide}>
              <StatRow icon="checkmark" tint={COLORS.green} soft={COLORS.greenSoft} value={`${correct}`} label="Correct" />
              <StatRow icon="close" tint={COLORS.error} soft={COLORS.errorBg} value={`${wrong}`} label="Wrong" />
              <StatRow icon="time" tint={COLORS.purple} soft={COLORS.purpleSoft} value={formatElapsed(elapsedSeconds)} label="Time" />
            </View>
          </Animated.View>

          {result.nextStageUnlocked && result.nextStageNumber !== null && (
            <Animated.View entering={FadeInDown.delay(cardDelay(0)).springify().damping(12)}>
              <LinearGradient colors={HERO_COLORS} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.card, styles.unlockCard]}>
                <UnlockBadge unlocked={unlocked} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.unlockTitle}>Stage {result.nextStageNumber} unlocked!</Text>
                  <Text style={styles.unlockSub}>A new level awaits in {categoryName}</Text>
                </View>
                <View style={styles.newPill}>
                  <Text style={styles.newPillText}>NEW</Text>
                </View>
              </LinearGradient>
            </Animated.View>
          )}

          {streak !== null && (
            <Animated.View entering={FadeInDown.delay(cardDelay(1)).springify().damping(12)} style={[styles.card, styles.rewardCard]}>
              <Flame skip={reduceMotion} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rewardTitle}>{streak} day streak</Text>
                <Text style={styles.rewardSub}>Come back tomorrow to keep the fire going</Text>
              </View>
            </Animated.View>
          )}
        </View>
      </ScrollView>

      <Animated.View entering={FadeInDown.delay(reduceMotion ? 0 : finale).duration(350)} style={[styles.actions, { paddingBottom: 16 + bottomInset }]}>
        {result.nextStageUnlocked && result.nextStageId ? (
          <PulseButton
            label={`Continue to Stage ${result.nextStageNumber}`}
            onPress={() => router.replace(`/stage/${result.nextStageId}`)}
            skip={reduceMotion}
          />
        ) : (
          <PulseButton label="Back to Category" onPress={() => router.replace(`/category/${categoryId}`)} skip={reduceMotion} />
        )}
        <Pressable
          onPress={() => router.push({ pathname: '/stage/[id]/results', params: { id: stageId } })}
          sound="click"
          style={({ pressed }) => [styles.btnSecondary, pressed && styles.pressed]}>
          <Ionicons name="book-outline" size={16} color={COLORS.purple} />
          <Text style={styles.btnSecondaryText}>Review Answers</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

// ─── Stars ──────────────────────────────────────────────────────────────

// One of the three big stars. Empty slots wait as faint outlines; an earned
// star slams in from large and tilted, with a ring bursting out behind it.
// The middle star sits higher and bigger, like a podium.
function BigStar({ index, earned, skip }: { index: number; earned: boolean; skip: boolean }) {
  const middle = index === 1;
  const size = middle ? 72 : 54;
  const tilt = (index - 1) * 14;
  const land = useSharedValue(skip && earned ? 1 : 0);
  const burst = useSharedValue(0);

  useEffect(() => {
    if (!earned || skip) return;
    const at = STAR_START + index * STAR_GAP;
    land.set(withDelay(at, withSpring(1, { damping: 8, stiffness: 170 })));
    burst.set(withDelay(at + 60, withTiming(1, { duration: 550, easing: Easing.out(Easing.cubic) })));
  }, [earned, skip, index, land, burst]);

  const starStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, land.value * 3),
    transform: [{ scale: 2.2 - 1.2 * land.value }, { rotate: `${tilt - 40 * (1 - land.value)}deg` }],
  }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: burst.value > 0 ? 1 - burst.value : 0,
    transform: [{ scale: 0.6 + burst.value * 1.2 }],
  }));

  return (
    <View style={[styles.starSlot, { width: size + 12, height: size + 12, marginTop: middle ? 0 : 22 }]}>
      <Ionicons name="star" size={size} color="rgba(255,255,255,0.18)" style={{ position: 'absolute', transform: [{ rotate: `${tilt}deg` }] }} />
      {earned && (
        <>
          <Animated.View style={[styles.starRing, { width: size * 1.5, height: size * 1.5, borderRadius: size }, ringStyle]} />
          <Animated.View style={[styles.starGlow, starStyle]}>
            <Ionicons name="star" size={size} color="#FFE27A" />
          </Animated.View>
        </>
      )}
    </View>
  );
}

// ─── Confetti & sparkles ────────────────────────────────────────────────

type Piece = { vx: number; up: number; fall: number; spin: number; w: number; h: number; round: boolean; color: string; delay: number; duration: number };

function makePieces(width: number): Piece[] {
  return Array.from({ length: 34 }, (_, i) => {
    const round = i % 4 === 0;
    const w = round ? 7 : 6 + Math.random() * 4;
    return {
      vx: (Math.random() * 2 - 1) * width * 0.5,
      up: 120 + Math.random() * 160,
      fall: 260 + Math.random() * 160,
      spin: (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 540),
      w,
      h: round ? 7 : 10 + Math.random() * 6,
      round,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      delay: Math.random() * 180,
      duration: 1700 + Math.random() * 700,
    };
  });
}

// A burst of confetti thrown up from behind the stars when the fanfare plays.
function Confetti({ delay }: { delay: number }) {
  const { width } = useWindowDimensions();
  const [pieces] = useState(() => makePieces(width));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 2 }]}>
      {pieces.map((piece, i) => (
        <ConfettiPiece key={i} piece={piece} delay={delay} originX={width / 2} />
      ))}
    </View>
  );
}

function ConfettiPiece({ piece, delay, originX }: { piece: Piece; delay: number; originX: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(delay + piece.delay, withTiming(1, { duration: piece.duration, easing: Easing.out(Easing.quad) })));
  }, [p, delay, piece]);

  const style = useAnimatedStyle(() => {
    const t = p.value;
    // Thrown up, then falling under gravity, fluttering as it spins.
    const y = -piece.up * 2 * t + (2 * piece.up + piece.fall) * t * t;
    return {
      opacity: t === 0 ? 0 : t > 0.75 ? (1 - t) / 0.25 : 1,
      transform: [
        { translateX: originX + piece.vx * t },
        { translateY: 230 + y },
        { rotate: `${piece.spin * t}deg` },
        // Flutter, but never flatten to exactly 0 (Android rejects a zero scale).
        { scaleX: piece.round ? 1 : Math.max(0.15, Math.abs(Math.cos(t * 18 + piece.delay))) },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        { position: 'absolute', left: -piece.w / 2, top: 0, width: piece.w, height: piece.h, borderRadius: piece.round ? piece.w / 2 : 2, backgroundColor: piece.color },
        style,
      ]}
    />
  );
}

// Little twinkling sparkles scattered over the hero.
const SPARKLES = [
  { top: '18%', left: '10%', size: 14, delay: 0 },
  { top: '12%', left: '84%', size: 11, delay: 500 },
  { top: '46%', left: '6%', size: 9, delay: 900 },
  { top: '40%', left: '90%', size: 13, delay: 300 },
  { top: '72%', left: '16%', size: 10, delay: 1200 },
  { top: '68%', left: '82%', size: 9, delay: 700 },
] as const;

function Sparkles() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {SPARKLES.map((s, i) => (
        <Twinkle key={i} {...s} />
      ))}
    </View>
  );
}

function Twinkle({ top, left, size, delay }: (typeof SPARKLES)[number]) {
  const reduceMotion = useReducedMotion();
  const t = useSharedValue(reduceMotion ? 0.6 : 0);
  useEffect(() => {
    if (reduceMotion) return;
    t.set(withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 700 }), withTiming(0.15, { duration: 900 })), -1, true)));
  }, [t, delay, reduceMotion]);
  const style = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ scale: 0.6 + t.value * 0.5 }, { rotate: `${t.value * 45}deg` }] }));
  return (
    <Animated.View style={[{ position: 'absolute', top, left }, style]}>
      <Ionicons name="sparkles" size={size} color="#FFFFFF" />
    </Animated.View>
  );
}

// ─── Cards & buttons ────────────────────────────────────────────────────

function StatRow({ icon, tint, soft, value, label }: { icon: keyof typeof Ionicons.glyphMap; tint: string; soft: string; value: string; label: string }) {
  return (
    <View style={styles.statRow}>
      <View style={[styles.statIcon, { backgroundColor: soft }]}>
        <Ionicons name={icon} size={15} color={tint} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

// A padlock that jiggles, then springs open when the next stage unlocks.
function UnlockBadge({ unlocked }: { unlocked: boolean }) {
  const pop = useSharedValue(1);
  const shake = useSharedValue(0);
  useEffect(() => {
    if (!unlocked) {
      shake.set(withDelay(250, withRepeat(withSequence(withTiming(-1, { duration: 60 }), withTiming(1, { duration: 60 })), 3, true)));
      return;
    }
    pop.set(withSequence(withTiming(1.35, { duration: 140 }), withSpring(1, { damping: 6, stiffness: 200 })));
  }, [unlocked, pop, shake]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }, { rotate: `${shake.value * 10}deg` }] }));
  return (
    <Animated.View style={[styles.unlockBadge, style]}>
      <Ionicons name={unlocked ? 'lock-open' : 'lock-closed'} size={20} color={COLORS.purple} />
    </Animated.View>
  );
}

// A flame that flickers gently.
function Flame({ skip }: { skip: boolean }) {
  const f = useSharedValue(0);
  useEffect(() => {
    if (skip) return;
    f.set(withRepeat(withSequence(withTiming(1, { duration: 420 }), withTiming(0, { duration: 520 })), -1, true));
  }, [f, skip]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: 1 + f.value * 0.12 }, { rotate: `${(f.value - 0.5) * 8}deg` }] }));
  return (
    <View style={styles.flameBubble}>
      <Animated.View style={style}>
        <Ionicons name="flame" size={22} color={COLORS.purple} />
      </Animated.View>
    </View>
  );
}

// The main action, breathing gently so it's clear what to tap next.
function PulseButton({ label, onPress, skip }: { label: string; onPress: () => void; skip: boolean }) {
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (skip) return;
    pulse.set(withDelay(2600, withRepeat(withSequence(withTiming(1, { duration: 700 }), withTiming(0, { duration: 700 })), -1)));
  }, [pulse, skip]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: 1 + pulse.value * 0.025 }] }));
  return (
    <Animated.View style={style}>
      <Pressable onPress={onPress} sound="click" style={({ pressed }) => [pressed && styles.pressed]}>
        <LinearGradient colors={HERO_COLORS} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.btnPrimary}>
          <Text style={styles.btnPrimaryText}>{label}</Text>
          <Ionicons name="arrow-forward" size={16} color={COLORS.white} />
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.loginBg },

  hero: { borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden', paddingBottom: 56 },
  heroInner: { alignItems: 'center', paddingHorizontal: 22, paddingTop: 10 },
  stagePill: { backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 999, paddingVertical: 6, paddingHorizontal: 14 },
  stagePillText: { color: COLORS.white, fontSize: 12.5, fontWeight: '700', letterSpacing: 0.2 },
  mascot: { marginTop: 10, alignItems: 'center', justifyContent: 'center' },
  mascotHalo: { position: 'absolute', width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(255,255,255,0.14)' },

  starRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 6, zIndex: 3 },
  starSlot: { alignItems: 'center', justifyContent: 'center' },
  starRing: { position: 'absolute', borderWidth: 3, borderColor: '#FFE27A' },
  starGlow: {
    shadowColor: '#FFE27A',
    shadowOpacity: 0.9,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
  },

  title: { color: COLORS.white, fontSize: 30, fontWeight: '800', marginTop: 8, letterSpacing: -0.4 },
  subtitle: { color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '500', marginTop: 4, textAlign: 'center' },

  body: { paddingHorizontal: 18, marginTop: -40, gap: 12 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: UI.radius,
    padding: 16,
    shadowColor: COLORS.purple,
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  scoreCard: { flexDirection: 'row', alignItems: 'center', gap: 18, padding: 18 },
  ringValue: { fontSize: 24, fontWeight: '800', color: COLORS.navy, letterSpacing: -0.5 },
  ringLabel: { fontSize: 11, fontWeight: '600', color: COLORS.gray, marginTop: -2 },
  scoreSide: { flex: 1, gap: 10 },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontSize: 16, fontWeight: '800', color: COLORS.navy, minWidth: 34 },
  statLabel: { fontSize: 13, fontWeight: '500', color: COLORS.gray },

  unlockCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  unlockBadge: { width: 46, height: 46, borderRadius: 23, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center' },
  unlockTitle: { fontSize: 15, fontWeight: '800', color: COLORS.white },
  unlockSub: { fontSize: 12, color: 'rgba(255,255,255,0.85)', marginTop: 2, fontWeight: '500' },
  newPill: { backgroundColor: '#FFE27A', borderRadius: 999, paddingVertical: 4, paddingHorizontal: 9 },
  newPillText: { fontSize: 10.5, fontWeight: '900', color: '#5A02C2', letterSpacing: 0.6 },

  rewardCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  flameBubble: { width: 46, height: 46, borderRadius: 23, backgroundColor: COLORS.purpleSoft, alignItems: 'center', justifyContent: 'center' },
  rewardTitle: { fontSize: 15, fontWeight: '800', color: COLORS.navy },
  rewardSub: { fontSize: 12, color: COLORS.gray, marginTop: 2, fontWeight: '500' },

  actions: { paddingHorizontal: 18, paddingTop: 12, gap: 10, backgroundColor: COLORS.loginBg },
  btnPrimary: { borderRadius: UI.radius, paddingVertical: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnPrimaryText: { fontSize: 16, fontWeight: '800', color: COLORS.white },
  btnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: UI.radius,
    paddingVertical: 15,
    borderWidth: 1.5,
    borderColor: COLORS.purpleSoft,
    backgroundColor: COLORS.white,
  },
  btnSecondaryText: { fontSize: 14.5, fontWeight: '700', color: COLORS.purple },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
