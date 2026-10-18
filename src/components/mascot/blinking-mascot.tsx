import { Image } from 'expo-image';
import { useCallback, useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Pressable } from '@/components/ui/pressable';
import { UI } from '@/constants/ui';

const FRAMES = {
  open: require('../../../assets/mascot/robot-open.png'),
  half: require('../../../assets/mascot/robot-half.png'),
  closed: require('../../../assets/mascot/robot-closed.png'),
};
const ASPECT = 720 / 953; // width / height of the frame images

// Small patches laid over the mouth while talking (shut smile line / half open).
const MOUTH = {
  shut: require('../../../assets/mascot/robot-mouth-shut.png'),
  half: require('../../../assets/mascot/robot-mouth-half.png'),
};
// Where the mouth patches sit, as a share of the frame.
const MOUTH_BOX = { left: '46.336%', top: '42.671%', width: '17.457%', height: '9.609%' } as const;

// One blink: eyes 0 (open) → 1 (half) → 2 (closed) → back to 0.
const blinkOnce = () =>
  withSequence(withTiming(2, { duration: 90 }), withDelay(50, withTiming(0, { duration: 110 })));

// Talking: the mouth flicks between shut (0), half (1) and open (2).
const chatter = () =>
  withRepeat(
    withSequence(
      withTiming(0, { duration: 90 }),
      withTiming(2, { duration: 110 }),
      withTiming(1, { duration: 80 }),
      withTiming(2, { duration: 100 }),
      withTiming(0, { duration: 90 }),
      withTiming(1, { duration: 90 }),
    ),
    -1,
  );

type Props = {
  /** Rendered width; height follows the artwork's aspect ratio. */
  size: number;
  /** Moves the mouth as if speaking, e.g. while a speech bubble types out. */
  talking?: boolean;
  style?: StyleProp<ViewStyle>;
};

// The Radiance robot. Blinks every few seconds (sometimes twice), floats
// gently, and blinks + hops when tapped. The blink swaps between three
// pre-rendered frames so the eyes stay crisp at any size. With `talking` the
// mouth opens and closes.
export function BlinkingMascot({ size, talking = false, style }: Props) {
  const reduceMotion = useReducedMotion();
  const eyes = useSharedValue(0);
  const float = useSharedValue(0);
  const hop = useSharedValue(0);
  const mouth = useSharedValue(2);

  useEffect(() => {
    mouth.set(talking ? chatter() : withTiming(2, { duration: 80 }));
    return () => cancelAnimation(mouth);
  }, [mouth, talking]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(() => {
        eyes.set(Math.random() < 0.25 ? withSequence(blinkOnce(), withDelay(90, blinkOnce())) : blinkOnce());
        schedule();
      }, 2200 + Math.random() * 2800);
    };
    schedule();
    return () => {
      clearTimeout(timer);
      cancelAnimation(eyes);
    };
  }, [eyes]);

  useEffect(() => {
    if (reduceMotion) return;
    const ease = Easing.inOut(Easing.sin);
    float.set(withRepeat(
      withSequence(withTiming(1, { duration: 1600, easing: ease }), withTiming(0, { duration: 1600, easing: ease })),
      -1,
    ));
    return () => cancelAnimation(float);
  }, [float, reduceMotion]);

  const onPress = useCallback(() => {
    eyes.set(blinkOnce());
    if (!reduceMotion) hop.set(withSequence(withTiming(1, { duration: 140 }), withSpring(0, { damping: 6, stiffness: 180 })));
  }, [eyes, hop, reduceMotion]);

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -float.value * size * 0.03 - hop.value * size * 0.08 }],
  }));
  const shadowStyle = useAnimatedStyle(() => {
    const lift = float.value * 0.5 + hop.value;
    return { opacity: 1 - lift * 0.35, transform: [{ scaleX: 1 - lift * 0.12 }] };
  });
  const halfStyle = useAnimatedStyle(() => ({ opacity: Math.round(eyes.value) === 1 ? 1 : 0 }));
  const closedStyle = useAnimatedStyle(() => ({ opacity: Math.round(eyes.value) === 2 ? 1 : 0 }));
  const mouthShutStyle = useAnimatedStyle(() => ({ opacity: Math.round(mouth.value) === 0 ? 1 : 0 }));
  const mouthHalfStyle = useAnimatedStyle(() => ({ opacity: Math.round(mouth.value) === 1 ? 1 : 0 }));

  const height = size / ASPECT;
  const frame = { width: size, height };

  return (
    <Pressable onPress={onPress} accessibilityRole="image" accessibilityLabel="Radiance robot mascot" style={style}>
      <View style={{ width: size, height: height + size * 0.06, alignItems: 'center' }}>
        <Animated.View
          style={[
            styles.shadow,
            { width: size * 0.62, height: size * 0.12, borderRadius: size, top: height - size * 0.08 },
            shadowStyle,
          ]}
        />
        <Animated.View style={[frame, bodyStyle]}>
          <Image source={FRAMES.open} style={frame} contentFit="contain" />
          <Animated.View style={[StyleSheet.absoluteFill, halfStyle]}>
            <Image source={FRAMES.half} style={frame} contentFit="contain" />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, closedStyle]}>
            <Image source={FRAMES.closed} style={frame} contentFit="contain" />
          </Animated.View>
          <Animated.View style={[styles.mouth, MOUTH_BOX, mouthShutStyle]}>
            <Image source={MOUTH.shut} style={StyleSheet.absoluteFill} contentFit="fill" />
          </Animated.View>
          <Animated.View style={[styles.mouth, MOUTH_BOX, mouthHalfStyle]}>
            <Image source={MOUTH.half} style={StyleSheet.absoluteFill} contentFit="fill" />
          </Animated.View>
        </Animated.View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shadow: { position: 'absolute', backgroundColor: UI.accentSoft },
  mouth: { position: 'absolute', opacity: 0 },
});
