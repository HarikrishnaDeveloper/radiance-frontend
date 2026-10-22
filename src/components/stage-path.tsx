import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { BlinkingMascot } from '@/components/mascot/blinking-mascot';
import { UI } from '@/constants/ui';
import { playSound } from '@/lib/sounds';
import type { StageSummary } from '@/types/api';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';

type Props = {
  stages: StageSummary[];
  onStagePress: (stage: StageSummary, index: number) => void;
  /** Horizontal padding already applied by the parent screen, subtracted from window width. */
  horizontalInset?: number;
  /** Y (inside the path) of the stage to play next — lets the screen scroll to it. */
  onCurrentY?: (y: number) => void;
};

type NodeState = 'done' | 'current' | 'open' | 'locked' | 'pro';
type NodeLook = NodeState | 'trophyOff' | 'trophyOn';

const NODE = 64;
const CURRENT_NODE = 76;
const LIP = 6; // the darker "underside" that makes nodes look like pressable buttons
const ROW = 118;
const TOP = 70; // room for Di and Di's bubble beside the first node
const BOTTOM = 70;
const LABEL_WIDTH = 104;
const MAX_CANVAS_WIDTH = 420;
const DI = 54; // Di, standing beside the stage to play next
const DI_ROOM = 16; // extra width either side so Di's bubble fits on one line
const GOLD = '#F5B800';

// Stages, and Di, glide down into place one after another — smooth, no bounce.
const slideIn = (delay: number) => FadeInDown.delay(delay).duration(750).easing(Easing.bezier(0.22, 1, 0.36, 1));

const LOOK: Record<NodeLook, { face: string; lip: string; icon: string }> = {
  done: { face: UI.accent, lip: UI.accentPressed, icon: UI.bg },
  current: { face: UI.accent, lip: UI.accentPressed, icon: UI.bg },
  open: { face: UI.accentSoft, lip: '#DCC6FF', icon: UI.accent },
  pro: { face: UI.accentSoft, lip: '#DCC6FF', icon: UI.accent },
  locked: { face: '#EDEDED', lip: '#D4D4D4', icon: '#A6A6A6' },
  trophyOff: { face: '#EDEDED', lip: '#D4D4D4', icon: '#A6A6A6' },
  trophyOn: { face: '#FFC93C', lip: '#E0A800', icon: UI.bg },
};

// A winding "road" of stages, game-style: raised round buttons that press
// down and pop in one by one, a violet road with lane markings up to the
// student's current stage and dots beyond it, gold stars under every finished
// stage, Di waiting beside the stage to play next and a trophy at the end.
export function StagePath({ stages, onStagePress, horizontalInset = 44, onCurrentY }: Props) {
  const { width: windowWidth } = useWindowDimensions();
  const width = Math.min(Math.max(windowWidth - horizontalInset, 240), MAX_CANVAS_WIDTH);
  // Narrow phones squeeze the sideways swing so nodes and labels stay on screen.
  const amplitude = Math.min(width * 0.24, (width - LABEL_WIDTH) / 2);

  const currentIndex = stages.findIndex((s) => s.status === 'UNLOCKED' || s.status === 'IN_PROGRESS');
  const allDone = stages.length > 0 && stages.every((s) => s.status === 'COMPLETED');
  // How far along the road the violet "progress" line reaches (the trophy is index stages.length).
  const reached = allDone ? stages.length : Math.max(currentIndex, 0);

  // One extra point for the trophy at the end of the road.
  const points = useMemo(
    () =>
      Array.from({ length: stages.length + 1 }, (_, i) => ({
        x: width / 2 + amplitude * Math.sin((i * Math.PI) / 4),
        y: TOP + i * ROW,
      })),
    [stages.length, width, amplitude]
  );

  const road = (upTo: number) => {
    if (upTo < 1) return '';
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i <= upTo; i++) {
      const a = points[i - 1];
      const b = points[i];
      const midY = (a.y + b.y) / 2;
      d += ` C ${a.x} ${midY}, ${b.x} ${midY}, ${b.x} ${b.y}`;
    }
    return d;
  };

  useEffect(() => {
    if (currentIndex >= 0) onCurrentY?.(points[currentIndex].y);
  }, [currentIndex, points, onCurrentY]);

  const height = TOP + stages.length * ROW + BOTTOM;
  const trophy = points[stages.length];
  const reduceMotion = useReducedMotion();

  // Di stands on the roomier side of the stage to play next (or the trophy).
  const diAt = allDone ? trophy : currentIndex >= 0 ? points[currentIndex] : null;
  const di = diAt && {
    x: Math.min(Math.max(diAt.x < width / 2 ? diAt.x + 52 : diAt.x - 52 - DI, 0), width - DI),
    y: diAt.y - DI / 2 - 22,
  };

  return (
    <View style={{ width, height, alignSelf: 'center' }}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Path d={road(stages.length)} stroke="#E2E2E2" strokeWidth={10} strokeLinecap="round" strokeDasharray="1 18" fill="none" />
        <Path d={road(reached)} stroke={UI.accent} strokeWidth={12} strokeLinecap="round" fill="none" />
        <Path d={road(reached)} stroke={UI.bg} strokeOpacity={0.55} strokeWidth={2} strokeDasharray="6 10" fill="none" />
      </Svg>

      {stages.map((stage, i) => {
        const state: NodeState =
          stage.status === 'COMPLETED'
            ? 'done'
            : stage.requiresSubscription
              ? 'pro'
              : i === currentIndex
                ? 'current'
                : stage.status === 'LOCKED'
                  ? 'locked'
                  : 'open';
        const size = state === 'current' ? CURRENT_NODE : NODE;
        return (
          <Animated.View
            key={stage.id}
            entering={reduceMotion ? undefined : slideIn(Math.min(i, 8) * 130)}
            style={[styles.slot, { left: points[i].x - LABEL_WIDTH / 2, top: points[i].y - size / 2 }]}
            pointerEvents="box-none">
            <Node
              size={size}
              state={state}
              label={stage.stageNumber}
              pulse={state === 'current'}
              onPress={() => onStagePress(stage, i)}
              accessibilityLabel={`Stage ${stage.stageNumber}, ${stage.title}, ${
                state === 'done' ? `${stage.starsEarned} of ${stage.rewardStars} stars` : state
              }`}
            />
            {state === 'done' && <Stars earned={stage.starsEarned} max={stage.rewardStars} />}
            <Text style={[styles.label, state === 'current' && styles.labelCurrent]} numberOfLines={1}>
              {stage.title}
            </Text>
          </Animated.View>
        );
      })}

      {di && (
        <Animated.View
          entering={reduceMotion ? undefined : slideIn(900)}
          pointerEvents="box-none"
          style={[styles.di, { left: di.x - DI_ROOM, top: di.y }]}>
          <View style={styles.diBubble}>
            <Text style={styles.diBubbleText}>{allDone ? 'You did it!' : "Let's go!"}</Text>
          </View>
          <BlinkingMascot size={DI} />
        </Animated.View>
      )}

      <View style={[styles.slot, { left: trophy.x - LABEL_WIDTH / 2, top: trophy.y - NODE / 2 }]} pointerEvents="none">
        <Node size={NODE} state={allDone ? 'trophyOn' : 'trophyOff'} icon="trophy" />
        <Text style={[styles.label, allDone && styles.labelCurrent]}>{allDone ? 'Subject complete' : 'Finish'}</Text>
      </View>
    </View>
  );
}

function Node({
  size,
  state,
  label,
  icon,
  pulse,
  onPress,
  accessibilityLabel,
}: {
  size: number;
  state: NodeLook;
  label?: number;
  icon?: keyof typeof Ionicons.glyphMap;
  pulse?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const look = LOOK[state];
  // A locked stage shakes its head (with a little "nope") when tapped.
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value * 5 }] }));
  const press = () => {
    if (state === 'locked') {
      playSound('wrong');
      shake.set(withSequence(...[-1, 1, -1, 1, 0].map((v) => withTiming(v, { duration: 55 }))));
    }
    onPress?.();
  };
  const glyph: keyof typeof Ionicons.glyphMap | null =
    icon ?? (state === 'done' ? 'checkmark' : state === 'current' ? 'play' : state === 'locked' || state === 'pro' ? 'lock-closed' : null);

  return (
    <Animated.View style={[{ width: size, height: size + LIP }, shakeStyle]}>
      {pulse && <PulseRing size={size} />}
      {/* Underside — stays put while the face presses down onto it. */}
      <View style={[styles.round, { width: size, height: size, borderRadius: size / 2, top: LIP, backgroundColor: look.lip }]} />
      <Pressable
        onPress={press}
        disabled={!onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [
          styles.round,
          styles.face,
          { width: size, height: size, borderRadius: size / 2, backgroundColor: look.face },
          pressed && { transform: [{ translateY: LIP - 1 }] },
        ]}>
        {glyph ? (
          <Ionicons name={glyph} size={Math.round(size * (glyph === 'checkmark' ? 0.46 : 0.36))} color={look.icon} />
        ) : (
          <Text style={[styles.number, { color: look.icon }]}>{label}</Text>
        )}
      </Pressable>
      {state === 'pro' && (
        <View style={styles.proBadge}>
          <Text style={styles.proText}>PRO</Text>
        </View>
      )}
    </Animated.View>
  );
}

function PulseRing({ size }: { size: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1, false);
  }, [t]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.5 * (1 - t.value),
    transform: [{ scale: 1 + 0.45 * t.value }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.round, { width: size, height: size, borderRadius: size / 2, top: LIP / 2, backgroundColor: UI.accent }, style]}
    />
  );
}

function Stars({ earned, max }: { earned: number; max: number }) {
  return (
    <View style={styles.stars}>
      {Array.from({ length: Math.max(max, 1) }, (_, i) => (
        <Ionicons key={i} name={i < earned ? 'star' : 'star-outline'} size={13} color={i < earned ? GOLD : '#C9C9C9'} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { position: 'absolute', width: LABEL_WIDTH, alignItems: 'center' },
  round: { position: 'absolute', left: 0 },
  face: { top: 0, alignItems: 'center', justifyContent: 'center' },
  number: { fontSize: 22, fontWeight: '700' },
  label: { marginTop: 6, fontSize: 12.5, fontWeight: '500', color: UI.grey, textAlign: 'center', maxWidth: LABEL_WIDTH },
  labelCurrent: { color: UI.text, fontWeight: '700' },
  stars: { flexDirection: 'row', gap: 2, marginTop: 6 },

  di: { position: 'absolute', width: DI + DI_ROOM * 2, alignItems: 'center' },
  diBubble: {
    backgroundColor: UI.accent,
    borderRadius: UI.radius,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 2,
  },
  diBubbleText: { fontSize: 10.5, fontWeight: '800', color: UI.bg },

  proBadge: {
    position: 'absolute',
    top: -6,
    right: -10,
    backgroundColor: UI.accent,
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderWidth: 2,
    borderColor: UI.bg,
  },
  proText: { fontSize: 9, fontWeight: '800', color: UI.bg },
});
