import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { Fragment, useCallback, useState } from 'react';
import { ActivityIndicator, Platform, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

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
  lilac: '#EADCFF',
  hairline: '#EFEAF7',
  magenta: '#C026D3',
};

// Gold / silver / bronze for ranks 1–3.
const METAL = {
  1: { crown: '#F5B524', text: '#C98A0A', column: ['#D9C2FF', '#EEE3FF'] as const, avatarRing: '#FFFFFF' },
  2: { crown: '#B7BCCB', text: '#8A90A3', column: ['#E7E9F1', '#F5F6FA'] as const, avatarRing: '#FFFFFF' },
  3: { crown: '#D98A5B', text: '#B8693A', column: ['#FBE1C5', '#FFF4E8'] as const, avatarRing: '#FFFFFF' },
};
const RANK_TEXT: Record<number, string> = { 1: C.violet, 2: '#7A7F92', 3: '#B8693A' };

const SERIF = Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' });

const initials = (name: string) => {
  const parts = name.trim().split(/\s+/);
  return (parts.length > 1 ? `${parts[0][0]}${parts[1][0]}` : name.slice(0, 2)).toUpperCase();
};

const HOW_IT_WORKS =
  'Ranked by your average best score on each full paper taken in Exam mode, with UPSC marking (+2 / −⅔). Practice and daily tasks don’t add marks.';

// Leaderboard tab: the All India ranking from full-paper tests in Exam mode.
// Your rank and average score up top, a podium for the top three, then the
// full list with you highlighted.
export default function LeaderboardScreen() {
  const { token } = useAuth();
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const headerRef = useTourTarget('leaderboardHeader');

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

  return (
    <View style={styles.screen}>
      <Backdrop />
      <SafeAreaView edges={['top']} style={styles.flex}>
        <ScrollView
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.violet} colors={[C.violet]} />}>
          <View ref={headerRef} collapsable={false}>
            <View style={styles.titleRow}>
              <View style={styles.flex}>
                <Text style={styles.eyebrow}>
                  {data ? `${total.toLocaleString()} ${total === 1 ? 'aspirant' : 'aspirants'}` : 'All India'}
                </Text>
                <Text style={styles.title}>Leaderboard</Text>
                <Text style={styles.subtitle}>Full paper tests in Exam mode</Text>
              </View>
              <Pressable
                onPress={() => dialog.alert('How ranking works', HOW_IT_WORKS)}
                style={({ pressed }) => [styles.infoBtn, pressed && { opacity: 0.8 }]}
                accessibilityRole="button"
                accessibilityLabel="How ranking works">
                <Ionicons name="information-circle-outline" size={26} color={C.violet} />
              </Pressable>
            </View>

            {data && <RankCard data={data} />}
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
            <View style={[styles.listCard, styles.empty]}>
              <MaterialCommunityIcons name="trophy-outline" size={34} color={C.violet} />
              <Text style={styles.emptyTitle}>No rankings yet</Text>
              <Text style={styles.emptyText}>Take a full paper test in Exam mode to be the first on the board.</Text>
              <Pressable onPress={() => router.push('/tests')} style={styles.btn} accessibilityRole="button">
                <Text style={styles.btnText}>Take a full paper</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Podium top={data.top} />
              <Animated.View entering={FadeInUp.delay(150).duration(400)} style={styles.listCard}>
                {data.top.map((entry, i) => (
                  <RankRow key={entry.userId} entry={entry} divider={i > 0 && !entry.isMe && !data.top[i - 1].isMe} />
                ))}
                {data.me && !meInList && (
                  <>
                    <Text style={styles.gapText}>···</Text>
                    <RankRow entry={data.me} divider={false} />
                  </>
                )}
              </Animated.View>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

// Soft lavender wash with two large faint circles, like the reference.
function Backdrop() {
  const { width } = useWindowDimensions();
  return (
    <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
      <LinearGradient colors={['#F3ECFF', '#FAF7FF', '#FFFFFF']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
      <View style={[styles.blob, { width: width * 0.9, height: width * 0.9, top: -width * 0.45, right: -width * 0.35 }]} />
      <View style={[styles.blob, { width: width * 0.7, height: width * 0.7, top: width * 0.95, left: -width * 0.45, opacity: 0.6 }]} />
    </View>
  );
}

// ─── Your rank ──────────────────────────────────────────────────────────

function RankCard({ data }: { data: LeaderboardResponse }) {
  const me = data.me;
  const total = data.totalRanked;

  if (!me) {
    return (
      <View style={styles.rankCard}>
        <View style={styles.rankBox}>
          <Text style={styles.rankNumber}>—</Text>
          <Text style={styles.rankTop}>Not ranked</Text>
        </View>
        <View style={styles.rankDivider} />
        <Pressable onPress={() => router.push('/tests')} style={styles.rankInfo} accessibilityRole="button">
          <Text style={styles.scoreLabel}>Get your All India rank</Text>
          <View style={styles.ctaRow}>
            <Text style={styles.ctaText}>Take a full paper</Text>
            <Ionicons name="arrow-forward" size={15} color={C.violet} />
          </View>
        </Pressable>
      </View>
    );
  }

  const topPct = Math.max(1, Math.ceil((me.rank / Math.max(total, 1)) * 100));
  const above = data.top.find((e) => e.rank === me.rank - 1);
  const gap = above ? Math.max(0, Math.round((above.scorePercent - me.scorePercent) * 10) / 10) : null;
  // Always show a sliver, even at 0% or below, so the bar reads as a bar.
  const fill = Math.min(Math.max(me.scorePercent, 4), 100);
  const note =
    me.rank === 1
      ? 'You lead All India'
      : gap !== null
        ? `${gap}% behind #${me.rank - 1}`
        : `${me.papersAttempted} ${me.papersAttempted === 1 ? 'paper' : 'papers'} counted`;

  return (
    <View style={styles.rankCard} accessible accessibilityLabel={`Your rank ${me.rank} of ${total}, average score ${me.scorePercent}%. ${note}`}>
      <View style={styles.rankBox}>
        <Text style={styles.rankNumber}>{me.rank}</Text>
        <Text style={styles.rankTop}>Top {topPct}%</Text>
      </View>
      <View style={styles.rankDivider} />
      <View style={styles.rankInfo}>
        <View style={styles.scoreHead}>
          <Text style={styles.scoreLabel}>Your average score</Text>
          <Text style={styles.scoreValue}>{me.scorePercent}%</Text>
        </View>
        <View style={styles.track}>
          <LinearGradient colors={[C.violet, C.magenta]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fill, { width: `${fill}%` }]} />
        </View>
        <Text style={styles.scoreNote} numberOfLines={1}>
          {note}
        </Text>
      </View>
    </View>
  );
}

// ─── Podium ─────────────────────────────────────────────────────────────

function Podium({ top }: { top: LeaderboardEntry[] }) {
  const { width } = useWindowDimensions();
  const scale = Math.min(Math.max(width / 390, 0.85), 1.25);
  const heights: Record<1 | 2 | 3, number> = { 1: 186 * scale, 2: 158 * scale, 3: 148 * scale };

  return (
    <View style={[styles.podium, { height: heights[1] + 54 * scale }]}>
      {/* Soft glow behind the winner, plus a little confetti. */}
      <View style={[styles.glow, { width: width * 0.8, height: heights[1] * 0.9, bottom: heights[1] * 0.25 }]} />
      <Confetti color="#F7C873" left="12%" top="18%" rotate="35deg" />
      <Confetti color="#8EC5FF" left="6%" top="34%" rotate="-40deg" />
      <Confetti color="#C9A2FF" right="9%" top="20%" rotate="-55deg" />
      <Confetti color="#F9D56E" right="5%" top="38%" rotate="-25deg" />

      {([2, 1, 3] as const).map((rank, i) => (
        <PodiumColumn key={rank} rank={rank} entry={top.find((e) => e.rank === rank)} height={heights[rank]} scale={scale} index={i} />
      ))}
    </View>
  );
}

function PodiumColumn({
  rank,
  entry,
  height,
  scale,
  index,
}: {
  rank: 1 | 2 | 3;
  entry: LeaderboardEntry | undefined;
  height: number;
  scale: number;
  index: number;
}) {
  const metal = METAL[rank];
  const first = rank === 1;
  const avatar = (first ? 50 : 42) * scale;

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 90).duration(450)}
      style={[styles.column, { flex: first ? 1.12 : 1, opacity: entry ? 1 : 0.55 }]}
      accessible
      accessibilityLabel={entry ? `Rank ${rank}, ${entry.isMe ? 'you' : entry.name}, ${entry.scorePercent}%` : `Rank ${rank}, open`}>
      <MaterialCommunityIcons name="crown" size={(first ? 50 : 36) * scale} color={metal.crown} style={styles.crown} />
      <LinearGradient colors={metal.column} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={[styles.columnBody, { height }]}>
        <View style={[styles.podiumAvatar, { width: avatar, height: avatar, borderRadius: avatar / 2 }, entry?.isMe ? styles.avatarMe : styles.avatarOther]}>
          {entry?.isMe ? (
            <Text style={[styles.avatarInitials, { fontSize: 17 * scale }]}>{initials(entry.name)}</Text>
          ) : (
            <Ionicons name="person" size={avatar * 0.45} color="#FFFFFF" />
          )}
        </View>
        <Text style={[styles.podiumName, first && styles.podiumNameFirst, { fontSize: (first ? 17 : 14) * scale }]} numberOfLines={1}>
          {entry ? (entry.isMe ? 'You' : entry.name.split(' ')[0]) : 'Open spot'}
        </Text>
        <Text style={[styles.podiumScore, { fontSize: (first ? 14 : 12.5) * scale }]}>{entry ? `${entry.scorePercent}%` : '—'}</Text>
        <View style={styles.laurel}>
          <MaterialCommunityIcons name="leaf" size={16 * scale} color={metal.text} style={styles.leafLeft} />
          <Text style={[styles.laurelNumber, { color: metal.text, fontSize: (first ? 34 : 28) * scale }]}>{rank}</Text>
          <MaterialCommunityIcons name="leaf" size={16 * scale} color={metal.text} style={styles.leafRight} />
        </View>
      </LinearGradient>
    </Animated.View>
  );
}

function Confetti({ color, rotate, ...pos }: { color: string; rotate: string; left?: `${number}%`; right?: `${number}%`; top: `${number}%` }) {
  return <View style={[styles.confetti, pos, { backgroundColor: color, transform: [{ rotate }] }]} />;
}

// ─── List ───────────────────────────────────────────────────────────────

function RankRow({ entry, divider }: { entry: LeaderboardEntry; divider: boolean }) {
  return (
    <Fragment>
      {divider && <View style={styles.rowDivider} />}
      <View
        style={[styles.row, entry.isMe && styles.rowMe]}
        accessible
        accessibilityLabel={`Rank ${entry.rank}, ${entry.isMe ? 'you' : entry.name}, ${entry.scorePercent}%`}>
        <Text style={[styles.rowRank, { color: RANK_TEXT[entry.rank] ?? C.muted }]}>{entry.rank}</Text>
        <View style={[styles.rowAvatar, entry.isMe && styles.rowAvatarMe]}>
          {entry.isMe ? (
            <Text style={styles.rowInitials}>{initials(entry.name)}</Text>
          ) : (
            <Ionicons name="person" size={18} color="#7D7891" />
          )}
        </View>
        <Text style={[styles.rowName, entry.isMe && styles.rowNameMe]} numberOfLines={1}>
          {entry.isMe ? 'You' : entry.name}
        </Text>
        <Text style={[styles.rowScore, entry.isMe && styles.rowScoreMe]}>{entry.scorePercent}%</Text>
        <View style={styles.rowCrown}>
          {entry.rank === 1 && <MaterialCommunityIcons name="crown" size={20} color={METAL[1].crown} />}
        </View>
      </View>
    </Fragment>
  );
}

const shadow = '0px 6px 20px rgba(91, 33, 182, 0.08)';

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  flex: { flex: 1 },
  body: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 28 },
  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
  muted: { color: C.muted, textAlign: 'center' },
  btn: { marginTop: 16, alignSelf: 'center', backgroundColor: C.violet, paddingVertical: 12, paddingHorizontal: 26, borderRadius: 8 },
  btnText: { color: '#FFFFFF', fontWeight: '700' },
  blob: { position: 'absolute', borderRadius: 9999, backgroundColor: '#EBDDFF', opacity: 0.45 },

  // Title
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  eyebrow: { fontSize: 15, color: C.muted },
  title: { fontSize: 34, fontWeight: '800', color: C.ink, letterSpacing: -0.8, marginTop: 2 },
  subtitle: { fontSize: 15, color: C.muted, marginTop: 2 },
  infoBtn: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: shadow,
  },

  // Rank card
  rankCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
    padding: 10,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    boxShadow: shadow,
  },
  rankBox: { width: 96, paddingVertical: 14, borderRadius: 16, backgroundColor: '#FAF6FF', alignItems: 'center' },
  rankNumber: { fontSize: 32, fontWeight: '800', color: C.violet, fontVariant: ['tabular-nums'] },
  rankTop: { fontSize: 13, fontWeight: '700', color: C.violet, marginTop: 2 },
  rankDivider: { width: 1, alignSelf: 'stretch', marginVertical: 10, marginHorizontal: 14, backgroundColor: C.hairline },
  rankInfo: { flex: 1, paddingRight: 6 },
  scoreHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  scoreLabel: { fontSize: 13.5, color: C.muted },
  scoreValue: { fontSize: 16, fontWeight: '800', color: C.ink, fontVariant: ['tabular-nums'] },
  track: { height: 7, borderRadius: 4, backgroundColor: '#EEE9F7', marginTop: 10, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  scoreNote: { fontSize: 13.5, color: C.muted, marginTop: 10 },
  ctaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  ctaText: { fontSize: 15, fontWeight: '700', color: C.violet },

  // Podium
  podium: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 18, paddingHorizontal: 4 },
  glow: { position: 'absolute', alignSelf: 'center', left: '10%', borderRadius: 9999, backgroundColor: '#E5D4FF', opacity: 0.55 },
  confetti: { position: 'absolute', width: 8, height: 22, borderRadius: 4 },
  column: { alignItems: 'center' },
  crown: { marginBottom: -2 },
  columnBody: {
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingTop: 12,
    paddingHorizontal: 6,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: 'rgba(255,255,255,0.8)',
  },
  podiumAvatar: { alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#FFFFFF' },
  avatarMe: { backgroundColor: '#FFFFFF' },
  avatarOther: { backgroundColor: '#9C97AE' },
  avatarInitials: { fontWeight: '800', color: '#3B3450' },
  podiumName: { fontWeight: '700', color: C.ink, marginTop: 8, maxWidth: '100%' },
  podiumNameFirst: { fontWeight: '800' },
  podiumScore: { color: C.muted, marginTop: 2, fontVariant: ['tabular-nums'] },
  laurel: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  laurelNumber: { fontFamily: SERIF, fontWeight: '700', marginHorizontal: 2 },
  leafLeft: { transform: [{ rotate: '-35deg' }, { scaleX: -1 }] },
  leafRight: { transform: [{ rotate: '35deg' }] },

  // List
  listCard: {
    marginTop: -2,
    padding: 10,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    boxShadow: shadow,
  },
  empty: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 20, marginTop: 22 },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: C.ink, marginTop: 10 },
  emptyText: { fontSize: 14, color: C.muted, textAlign: 'center', marginTop: 4, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 16 },
  rowMe: { backgroundColor: C.lavender },
  rowDivider: { height: 1, backgroundColor: C.hairline, marginHorizontal: 12 },
  rowRank: { width: 22, fontSize: 16, fontWeight: '700', textAlign: 'center', fontVariant: ['tabular-nums'] },
  rowAvatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#F1EDF8', alignItems: 'center', justifyContent: 'center' },
  rowAvatarMe: { backgroundColor: '#FFFFFF' },
  rowInitials: { fontSize: 14, fontWeight: '800', color: '#3B3450' },
  rowName: { flex: 1, fontSize: 15.5, color: C.ink },
  rowNameMe: { fontWeight: '800' },
  rowScore: { fontSize: 15, color: C.ink, fontVariant: ['tabular-nums'] },
  rowScoreMe: { color: C.violet, fontWeight: '800' },
  rowCrown: { width: 22, alignItems: 'center' },
  gapText: { textAlign: 'center', color: C.muted, fontWeight: '700', paddingVertical: 2 },
});
