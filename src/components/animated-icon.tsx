import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { UI } from '@/constants/ui';

// Must match the native splash (app.json expo-splash-screen image + imageWidth)
// so the hand-off from the native splash is pixel-identical.
const SPLASH_ICON = require('../../assets/images/splash-icon.png');
const ICON_SIZE = 200;
const WORDMARK = require('../../assets/images/logo-with-text-clean.png');
const WORDMARK_WIDTH = 150;
const WORDMARK_ASPECT = 900 / 212;

// Keep the brand on screen long enough to register, even when everything is instant.
const MIN_VISIBLE_MS = 700;
// Only show a progress bar if loading is genuinely slow.
const SLOW_MS = 1400;
// Never leave the native splash up if the logo somehow fails to draw.
const NATIVE_HIDE_FALLBACK_MS = 800;
const EXIT_MS = 450;
const ease = Easing.bezier(0.33, 0, 0.2, 1);

/**
 * Takes over from the native splash with an identical frame, then lifts the
 * mark and reveals the wordmark while the app gets ready. Shows a slim
 * progress bar if that takes a while, and fades out once `ready`.
 */
export function AnimatedSplashOverlay({ ready }: { ready: boolean }) {
  const [visible, setVisible] = useState(true);
  const [minElapsed, setMinElapsed] = useState(false);
  const [slow, setSlow] = useState(false);
  const nativeHidden = useRef(false);

  const overlay = useSharedValue(1);
  const reveal = useSharedValue(0); // 0 = native-identical frame, 1 = mark + wordmark
  const exit = useSharedValue(0);
  const bar = useSharedValue(0);

  const leaving = ready && minElapsed;

  // Hide the native splash only once our identical logo is actually on screen,
  // so there's no white flash between the two.
  const hideNative = () => {
    if (nativeHidden.current) return;
    nativeHidden.current = true;
    SplashScreen.hide();
    reveal.set(withDelay(120, withTiming(1, { duration: 520, easing: ease })));
  };

  useEffect(() => {
    const fallback = setTimeout(hideNative, NATIVE_HIDE_FALLBACK_MS);
    const min = setTimeout(() => setMinElapsed(true), MIN_VISIBLE_MS);
    const slowTimer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      clearTimeout(fallback);
      clearTimeout(min);
      clearTimeout(slowTimer);
    };
    // hideNative only touches refs/shared values; run once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!slow || leaving) return;
    bar.set(withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), -1));
    return () => cancelAnimation(bar);
  }, [slow, leaving, bar]);

  useEffect(() => {
    if (!leaving) return;
    exit.set(withTiming(1, { duration: EXIT_MS, easing: ease }));
    overlay.set(
      withTiming(0, { duration: EXIT_MS, easing: ease }, (finished) => {
        if (finished) scheduleOnRN(setVisible, false);
      }),
    );
  }, [leaving, exit, overlay]);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: overlay.get() }));
  const contentStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + exit.get() * 0.04 }] }));
  const markStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -reveal.get() * 28 }, { scale: 1 - reveal.get() * 0.18 }],
  }));
  const wordmarkStyle = useAnimatedStyle(() => ({
    opacity: reveal.get(),
    transform: [{ translateY: (1 - reveal.get()) * 10 }],
  }));
  const barStyle = useAnimatedStyle(() => ({
    opacity: slow && !leaving ? 1 : 0,
    transform: [{ translateX: -40 + bar.get() * 120 }],
  }));

  if (!visible) return null;

  return (
    <Animated.View style={[styles.overlay, { pointerEvents: leaving ? 'none' : 'auto' }, overlayStyle]}>
      <Animated.View style={[styles.center, contentStyle]}>
        <Animated.View style={markStyle}>
          <Image
            source={SPLASH_ICON}
            style={styles.icon}
            contentFit="contain"
            onDisplay={hideNative}
            accessibilityLabel="Radiance"
          />
        </Animated.View>
        <Animated.View style={[styles.below, wordmarkStyle]}>
          <Image source={WORDMARK} style={styles.wordmark} contentFit="contain" />
          <View style={styles.track}>
            <Animated.View style={[styles.bar, barStyle]} />
          </View>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: UI.bg,
    zIndex: 1000,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  icon: { width: ICON_SIZE, height: ICON_SIZE },
  // Positioned under the icon without shifting it, so frame 0 matches the native splash.
  below: { position: 'absolute', top: '50%', marginTop: ICON_SIZE * 0.36, alignItems: 'center' },
  wordmark: { width: WORDMARK_WIDTH, height: WORDMARK_WIDTH / WORDMARK_ASPECT },
  track: { width: 40, height: 3, borderRadius: 2, marginTop: 22, overflow: 'hidden' },
  bar: { width: 40, height: 3, borderRadius: 2, backgroundColor: UI.accent },
});
