import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { Fragment, useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BlinkingMascot } from '@/components/mascot/blinking-mascot';
import { useTourTarget } from '@/components/tour/tour';
import { dialog } from '@/components/ui/dialog';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { useAuth } from '@/context/auth-context';
import { api } from '@/lib/api-client';
import type { LeaderboardEntry, LeaderboardResponse } from '@/types/api';

const C = {
  ink: '#120A2A',
  muted: '#6B6680',
  violet: UI.accent,
  lavender: '#F4EDFF',
  hairline: '#EFEAF7',
  magenta: '#C026D3',
};

// Gold / silver / bronze for ranks 1–3: a bright face, a deeper edge, and a
// soft tint for chips.
const METAL = {
  1: { face: '#FFC93C', edge: '#E0A800', soft: '#FFF6DA', text: '#B07D00' },
  2: { face: '#C9CED9', edge: '#A2A8B6', soft: '#F2F3F7', text: '#7A7F92' },
  3: { face: '#E6A06E', edge: '#C47B47', soft: '#FCEFE5', text: '#A65F2E' },
} as const;
type Medal = keyof typeof METAL;
const isMedal = (rank: number): rank is Medal => rank >= 1 && rank <= 3;

// Everything glides down into place, slowly and without bounce.
const SMOOTH = Easing.bezier(0.22, 1, 0.36, 1);
const glideIn = (delay: number) => FadeInDown.delay(delay).duration(700).easing(SMOOTH);

const initials = (name: string) => {
  const parts = name.trim().split(/\s+/);
  return (parts.length > 1 ? `${parts[0][0]}${parts[1][0]}` : name.slice(0, 2)).toUpperCase();
};

// A league badge from how high the student ranks, so every rank feels like a level.
function tierFor(topPct: number): { name: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; color: string; soft: string } {
  if (topPct <= 1) return { name: 'Legend', icon: 'crown', color: C.violet, soft: C.lavender };
  if (topPct <= 10) return { name: 'Gold League', icon: 'trophy', color: METAL[1].text, soft: METAL[1].soft };
  if (topPct <= 25) return { name: 'Silver League', icon: 'medal', color: METAL[2].text, soft: METAL[2].soft };
  if (topPct <= 50) return { name: 'Bronze League', icon: 'medal', color: METAL[3].text, soft: METAL[3].soft };
  return { name: 'Rising Star', icon: 'star-shooting', color: C.violet, soft: C.lavender };
}

const HOW_IT_WORKS =
  'Ranked by your average best score on each full paper taken in Exam mode, with UPSC marking (+2 / −⅔). Practice and daily tasks don’t add marks.';

// Leaderboard tab: the All India ranking from full-paper tests in Exam mode.
// Game-style on a white page: your player card with league and score bar up
// top, a podium that rises for the top three, then the full list with medal
// chips and you highlighted.
export default function LeaderboardScreen() {
  const { token } = useAuth();
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const headerRef = useTourTarget('leaderboardHeader');
  const reduceMotion = useReducedMotion();

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setData(await api.leaderboard(token, setData));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the leaderboard.');
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const total = data?.totalRanked ?? 0;
  const meInList = data?.top.some((e) => e.isMe);
  const enter = (delay: number) => (reduceMotion ? undefined : glideIn(delay));

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={styles.flex}>
        <ScrollView
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.violet} colors={[C.violet]} />}>
          <View ref={headerRef} collapsable={false}>
            <Animated.View entering={enter(0)} style={styles.titleRow}>
              <View style={styles.flex}>
                <Text style={styles.title}>Leaderboard</Text>
                <Text style={styles.subtitle}>
                  {data ? `${total.toLocaleString()} ${total === 1 ? 'aspirant' : 'aspirants'} · All India` : 'All India'}
                </Text>
              </View>
              <Pressable
                onPress={() => dialog.alert('How ranking works', HOW_IT_WORKS)}
                style={({ pressed }) => [styles.infoBtn, pressed && { opacity: 0.8 }]}
                accessibilityRole="button"
                accessibilityLabel="How ranking works">
                <Ionicons name="information-circle-outline" size={22} color={C.violet} />
              </Pressable>
            </Animated.View>

            {data && (
              <Animated.View entering={enter(150)}>
                <RankCard data={data} reduceMotion={reduceMotion} />
              </Animated.View>
            )}
          </View>

          {!data ? (
            <View style={styles.center}>
              {error ? (
                <>
                  <Text style={styles.muted}>{error}</Text>
                  <Pressable onPress={load} style={styles.btn} accessibilityRole="button">
                    <Text style={styles.btnText}>Try again</Text>
                  </Pressable>
                </>
              ) : (
                <ActivityIndicator color={C.violet} />
              )}
            </View>
          ) : data.top.length === 0 ? (
            <Animated.View entering={enter(250)} style={[styles.card, styles.empty]}>
              <BlinkingMascot size={64} />
              <Text style={styles.emptyTitle}>The podium is empty!</Text>
              <Text style={styles.emptyText}>Take a full paper test in Exam mode to be the first on the board.</Text>
              <Pressable onPress={() => router.push('/tests')} sound="click" style={styles.btn} accessibilityRole="button">
                <Text style={styles.btnText}>Take a full paper</Text>
              </Pressable>
            </Animated.View>
          ) : (
            <>
              <Podium top={data.top} reduceMotion={reduceMotion} />
              <View style={[styles.card, styles.listCard]}>
                <Text style={styles.listTitle}>All India ranking</Text>
                {data.top.map((entry, i) => (
                  <Animated.View key={entry.userId} entering={enter(900 + Math.min(i, 10) * 90)}>
                    <RankRow entry={entry} divider={i > 0 && !entry.isMe && !data.top[i - 1].isMe} />
                  </Animated.View>
                ))}
                {data.me && !meInList && (
                  <Animated.View entering={enter(900 + Math.min(data.top.length, 10) * 90)}>
                    <View style={styles.gap}>
                      <View style={styles.gapDot} />
                      <View style={styles.gapDot} />
                      <View style={styles.gapDot} />
                    </View>
                    <RankRow entry={data.me} divider={false} />
                  </Animated.View>
                )}
              </View>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

// ─── Your player card ───────────────────────────────────────────────────

// Counts from 0 up to `target` after `delay` ms, easing out.
function useCountUp(target: number, delay: number, skip: boolean, duration = 1100) {
  const [value, setValue] = useState(skip ? target : 0);
  useEffect(() => {
    if (skip) return;
    const start = Date.now() + delay;
    let frame = 0;
    const tick = () => {
      const p = Math.min(1, Math.max(0, (Date.now() - start) / duration));
      setValue(Math.round(target * 10 * (1 - Math.pow(1 - p, 3))) / 10);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, delay, skip, duration]);
  return value;
}

function RankCard({ data, reduceMotion }: { data: LeaderboardResponse; reduceMotion: boolean }) {
  const me = data.me;
  const total = data.totalRanked;
  const score = useCountUp(me?.scorePercent ?? 0, 450, reduceMotion);

  // Not ranked yet: no card.
  if (!me) return null;

  const topPct = Math.max(1, Math.ceil((me.rank / Math.max(total, 1)) * 100));
  const tier = tierFor(topPct);
  const above = data.top.find((e) => e.rank === me.rank - 1);
  const gap = above ? Math.max(0, Math.round((above.scorePercent - me.scorePercent) * 10) / 10) : null;
  const note =
    me.rank === 1
      ? 'You lead All India. Defend your crown!'
      : gap !== null
        ? `${gap}% more to pass #${me.rank - 1}`
        : `${me.papersAttempted} ${me.papersAttempted === 1 ? 'paper' : 'papers'} counted`;

  return (
    <View
      style={[styles.card, styles.rankCard]}
      accessible
      accessibilityLabel={`Your rank ${me.rank} of ${total}, ${tier.name}, average score ${me.scorePercent}%. ${note}`}>
      <LinearGradient colors={[C.violet, '#5A02C2']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.rankBadge}>
        <Text style={styles.rankHash}>#</Text>
        <Text style={styles.rankNumber} numberOfLines={1} adjustsFontSizeToFit>
          {me.rank}
        </Text>
        <Text style={styles.rankTop}>Top {topPct}%</Text>
      </LinearGradient>
      <View style={styles.rankInfo}>
        <View style={[styles.tier, { backgroundColor: tier.soft }]}>
          <MaterialCommunityIcons name={tier.icon} size={13} color={tier.color} />
          <Text style={[styles.tierText, { color: tier.color }]}>{tier.name}</Text>
        </View>
        <View style={styles.scoreHead}>
          <Text style={styles.scoreLabel}>Average score</Text>
          <Text style={styles.scoreValue}>{score}%</Text>
        </View>
        <ScoreBar percent={me.scorePercent} reduceMotion={reduceMotion} />
        <View style={styles.noteRow}>
          <Ionicons name={me.rank === 1 ? 'shield-checkmark' : 'flag'} size={13} color={C.violet} />
          <Text style={styles.scoreNote} numberOfLines={1}>
            {note}
          </Text>
        </View>
      </View>
    </View>
  );
}

// An XP-style bar: fills up when the screen opens, then a shine sweeps across
// it every few seconds.
function ScoreBar({ percent, reduceMotion }: { percent: number; reduceMotion: boolean }) {
  // Always show a sliver, even at 0% or below, so the bar reads as a bar.
  const target = Math.min(Math.max(percent, 4), 100);
  const fill = useSharedValue(reduceMotion ? target : 0);
  const shine = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) {
      fill.set(target);
      return;
    }
    fill.set(withDelay(450, withTiming(target, { duration: 1300, easing: SMOOTH })));
    shine.set(withDelay(1900, withRepeat(withTiming(1, { duration: 3000, easing: Easing.inOut(Easing.quad) }), -1)));
  }, [target, reduceMotion, fill, shine]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.value}%` }));
  const shineStyle = useAnimatedStyle(() => ({ left: `${-30 + Math.min(1, shine.value * 3) * 130}%` }));
  return (
    <View style={styles.track}>
      <Animated.View style={[styles.fill, fillStyle]}>
        <LinearGradient colors={[C.violet, C.magenta]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        <Animated.View style={[styles.shine, shineStyle]} />
      </Animated.View>
    </View>
  );
}

// ─── Podium ─────────────────────────────────────────────────────────────

function Podium({ top, reduceMotion }: { top: LeaderboardEntry[]; reduceMotion: boolean }) {
  const { width } = useWindowDimensions();
  const scale = Math.min(Math.max(width / 390, 0.85), 1.25);
  const heights: Record<Medal, number> = { 1: 112 * scale, 2: 84 * scale, 3: 66 * scale };

  return (
    <View style={styles.podium}>
      <Sparkle left="8%" top="8%" size={14} delay={0} reduceMotion={reduceMotion} />
      <Sparkle right="10%" top="4%" size={12} delay={700} reduceMotion={reduceMotion} />
      <Sparkle left="44%" top="-2%" size={10} delay={1300} reduceMotion={reduceMotion} />
      {([2, 1, 3] as const).map((rank, i) => (
        <PodiumColumn
          key={rank}
          rank={rank}
          entry={top.find((e) => e.rank === rank)}
          height={heights[rank]}
          scale={scale}
          delay={300 + i * 150}
          reduceMotion={reduceMotion}
        />
      ))}
    </View>
  );
}

// One podium step: the player (avatar ringed in their metal, a medal, name and
// score) above a white block that rises up from the floor.
function PodiumColumn({
  rank,
  entry,
  height,
  scale,
  delay,
  reduceMotion,
}: {
  rank: Medal;
  entry: LeaderboardEntry | undefined;
  height: number;
  scale: number;
  delay: number;
  reduceMotion: boolean;
}) {
  const metal = METAL[rank];
  const first = rank === 1;
  const avatar = (first ? 62 : 50) * scale;
  const rise = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) return;
    rise.set(withDelay(delay, withTiming(1, { duration: 900, easing: SMOOTH })));
  }, [rise, delay, reduceMotion]);
  const blockStyle = useAnimatedStyle(() => ({ height: height * rise.value }));

  return (
    <View
      style={[styles.column, { flex: first ? 1.15 : 1, opacity: entry ? 1 : 0.5 }]}
      accessible
      accessibilityLabel={entry ? `Rank ${rank}, ${entry.isMe ? 'you' : entry.name}, ${entry.scorePercent}%` : `Rank ${rank}, open`}>
      <Animated.View entering={reduceMotion ? undefined : glideIn(delay + 350)} style={styles.player}>
        {first && <MaterialCommunityIcons name="crown" size={34 * scale} color={metal.face} style={styles.crown} />}
        <View style={[styles.podiumAvatar, { width: avatar, height: avatar, borderRadius: avatar / 2, borderColor: metal.face }, entry?.isMe && styles.avatarMe]}>
          {entry?.isMe ? (
            <Text style={[styles.avatarInitials, { fontSize: 17 * scale }]}>{initials(entry.name)}</Text>
          ) : (
            <Ionicons name="person" size={avatar * 0.45} color="#B9B4C8" />
          )}
          <View style={[styles.medal, { backgroundColor: metal.face, borderColor: metal.edge }]}>
            <Text style={styles.medalText}>{rank}</Text>
          </View>
        </View>
        <Text style={[styles.podiumName, first && styles.podiumNameFirst, { fontSize: (first ? 15 : 13.5) * scale }]} numberOfLines={1}>
          {entry ? (entry.isMe ? 'You' : entry.name.split(' ')[0]) : 'Open spot'}
        </Text>
        <View style={[styles.scorePill, { backgroundColor: metal.soft }]}>
          <Text style={[styles.scorePillText, { color: metal.text }]}>{entry ? `${entry.scorePercent}%` : '—'}</Text>
        </View>
      </Animated.View>
      <Animated.View style={[styles.block, blockStyle]}>
        <View style={[styles.blockTop, { backgroundColor: metal.face }]} />
        <Text style={[styles.blockRank, { color: metal.text, fontSize: (first ? 30 : 24) * scale }]}>{rank}</Text>
      </Animated.View>
    </View>
  );
}

// A small twinkling sparkle over the podium.
function Sparkle({
  size,
  delay,
  reduceMotion,
  ...pos
}: {
  size: number;
  delay: number;
  reduceMotion: boolean;
  left?: `${number}%`;
  right?: `${number}%`;
  top: `${number}%`;
}) {
  const t = useSharedValue(reduceMotion ? 0.7 : 0);
  useEffect(() => {
    if (reduceMotion) return;
    t.set(withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 1100 }), withTiming(0.15, { duration: 1300 })), -1)));
  }, [t, delay, reduceMotion]);
  const style = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ scale: 0.7 + t.value * 0.4 }] }));
  return (
    <Animated.View pointerEvents="none" style={[styles.sparkle, pos, style]}>
      <Ionicons name="sparkles" size={size} color={METAL[1].face} />
    </Animated.View>
  );
}

// ─── List ───────────────────────────────────────────────────────────────

function RankRow({ entry, divider }: { entry: LeaderboardEntry; divider: boolean }) {
  const metal = isMedal(entry.rank) ? METAL[entry.rank] : null;
  return (
    <Fragment>
      {divider && <View style={styles.rowDivider} />}
      <View
        style={[styles.row, entry.isMe && styles.rowMe]}
        accessible
        accessibilityLabel={`Rank ${entry.rank}, ${entry.isMe ? 'you' : entry.name}, ${entry.scorePercent}%`}>
        <View style={[styles.rankChip, metal ? { backgroundColor: metal.face, borderColor: metal.edge } : styles.rankChipPlain]}>
          <Text style={[styles.rankChipText, !metal && { color: C.muted }]}>{entry.rank}</Text>
        </View>
        <View style={[styles.rowAvatar, entry.isMe && styles.rowAvatarMe]}>
          {entry.isMe ? <Text style={styles.rowInitials}>{initials(entry.name)}</Text> : <Ionicons name="person" size={17} color="#9C97AE" />}
        </View>
        <View style={styles.rowNameWrap}>
          <Text style={[styles.rowName, entry.isMe && styles.rowNameMe]} numberOfLines={1}>
            {entry.isMe ? 'You' : entry.name}
          </Text>
          <Text style={styles.rowSub}>
            {entry.papersAttempted} {entry.papersAttempted === 1 ? 'paper' : 'papers'}
          </Text>
        </View>
        {entry.isMe && (
          <View style={styles.youTag}>
            <Text style={styles.youTagText}>YOU</Text>
          </View>
        )}
        <Text style={[styles.rowScore, entry.isMe && styles.rowScoreMe]}>{entry.scorePercent}%</Text>
      </View>
    </Fragment>
  );
}

const shadow = '0px 6px 20px rgba(91, 33, 182, 0.08)';

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  flex: { flex: 1 },
  body: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 28 },
  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
  muted: { color: C.muted, textAlign: 'center' },
  btn: { marginTop: 16, alignSelf: 'center', backgroundColor: C.violet, paddingVertical: 12, paddingHorizontal: 26, borderRadius: UI.radius },
  btnText: { color: '#FFFFFF', fontWeight: '700' },
  card: { backgroundColor: UI.bg, borderRadius: UI.radius, borderWidth: 1, borderColor: C.hairline, boxShadow: shadow },

  // Title
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 28, fontWeight: '800', color: C.ink, letterSpacing: -0.6 },
  subtitle: { fontSize: 13.5, color: C.muted, marginTop: 1 },
  infoBtn: {
    width: 42,
    height: 42,
    borderRadius: UI.radius,
    backgroundColor: UI.bg,
    borderWidth: 1,
    borderColor: C.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Player card
  rankCard: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 18, padding: 12 },
  rankBadge: { width: 92, alignSelf: 'stretch', minHeight: 104, borderRadius: UI.radius, alignItems: 'center', justifyContent: 'center', backgroundColor: C.lavender, paddingHorizontal: 6 },
  rankHash: { fontSize: 13, fontWeight: '800', color: 'rgba(255,255,255,0.7)', marginBottom: -4 },
  rankNumber: { fontSize: 34, fontWeight: '900', color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  rankTop: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF', marginTop: 2, opacity: 0.9 },
  rankInfo: { flex: 1 },
  tier: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', borderRadius: UI.radius, paddingVertical: 3, paddingHorizontal: 8 },
  tierText: { fontSize: 11.5, fontWeight: '800', letterSpacing: 0.2 },
  scoreHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 8 },
  scoreLabel: { fontSize: 13, color: C.muted },
  scoreValue: { fontSize: 18, fontWeight: '900', color: C.ink, fontVariant: ['tabular-nums'] },
  track: { height: 10, borderRadius: 5, backgroundColor: '#F1EDF8', marginTop: 8, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5, overflow: 'hidden' },
  shine: { position: 'absolute', top: 0, bottom: 0, width: '30%', backgroundColor: 'rgba(255,255,255,0.45)', transform: [{ skewX: '-20deg' }] },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 },
  scoreNote: { flexShrink: 1, fontSize: 12.5, color: C.muted, fontWeight: '600' },

  // Podium
  podium: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 26, paddingHorizontal: 2 },
  sparkle: { position: 'absolute' },
  column: { alignItems: 'center' },
  player: { alignItems: 'center', paddingBottom: 10, alignSelf: 'stretch' },
  crown: { marginBottom: -4 },
  podiumAvatar: { alignItems: 'center', justifyContent: 'center', borderWidth: 3, backgroundColor: '#F4F2F8' },
  avatarMe: { backgroundColor: C.lavender },
  avatarInitials: { fontWeight: '800', color: C.violet },
  medal: {
    position: 'absolute',
    bottom: -9,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medalText: { fontSize: 11, fontWeight: '900', color: '#FFFFFF' },
  podiumName: { fontWeight: '700', color: C.ink, marginTop: 14, maxWidth: '100%' },
  podiumNameFirst: { fontWeight: '800' },
  scorePill: { marginTop: 4, borderRadius: UI.radius, paddingVertical: 2, paddingHorizontal: 8 },
  scorePillText: { fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  block: {
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: UI.bg,
    borderTopLeftRadius: UI.radius,
    borderTopRightRadius: UI.radius,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: C.hairline,
    boxShadow: shadow,
  },
  blockTop: { position: 'absolute', top: 0, left: 0, right: 0, height: 5 },
  blockRank: { fontWeight: '900' },

  // List
  listCard: { padding: 8, paddingTop: 12 },
  listTitle: { fontSize: 12, fontWeight: '800', color: C.muted, letterSpacing: 0.6, textTransform: 'uppercase', marginLeft: 10, marginBottom: 4 },
  empty: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 20, marginTop: 22 },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: C.ink, marginTop: 10 },
  emptyText: { fontSize: 14, color: C.muted, textAlign: 'center', marginTop: 4, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 10, borderRadius: UI.radius },
  rowMe: { backgroundColor: C.lavender, borderWidth: 1.5, borderColor: C.violet },
  rowDivider: { height: 1, backgroundColor: C.hairline, marginHorizontal: 10 },
  rankChip: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  rankChipPlain: { backgroundColor: '#F4F2F8', borderColor: '#F4F2F8' },
  rankChipText: { fontSize: 13, fontWeight: '900', color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  rowAvatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#F4F2F8', alignItems: 'center', justifyContent: 'center' },
  rowAvatarMe: { backgroundColor: UI.bg },
  rowInitials: { fontSize: 13, fontWeight: '800', color: C.violet },
  rowNameWrap: { flex: 1 },
  rowName: { fontSize: 15, color: C.ink, fontWeight: '600' },
  rowNameMe: { fontWeight: '800' },
  rowSub: { fontSize: 11.5, color: C.muted, marginTop: 1 },
  youTag: { backgroundColor: C.violet, borderRadius: UI.radius, paddingVertical: 2, paddingHorizontal: 6 },
  youTagText: { fontSize: 10, fontWeight: '900', color: '#FFFFFF', letterSpacing: 0.5 },
  rowScore: { fontSize: 15, fontWeight: '800', color: C.ink, fontVariant: ['tabular-nums'], minWidth: 48, textAlign: 'right' },
  rowScoreMe: { color: C.violet },
  gap: { flexDirection: 'row', justifyContent: 'center', gap: 4, paddingVertical: 6 },
  gapDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#CFC9DD' },
});
