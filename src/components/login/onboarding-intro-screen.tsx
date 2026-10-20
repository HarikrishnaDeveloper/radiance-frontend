import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BlinkingMascot } from '@/components/mascot/blinking-mascot';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';

import { COLORS } from './colors';
import { loginStyles } from './login-styles';

const GREETING = 'Hi there! I’m Di!';

type Props = {
  onBack: () => void;
  onContinue: () => void;
};

// Shown after "Get Started": Di introduces itself in a speech bubble before
// the sign-up form, like Duolingo's "Hi there! I'm Duo!" step.
export function OnboardingIntroScreen({ onBack, onContinue }: Props) {
  const { height, width } = useWindowDimensions();
  const compact = height < 700;
  // 1 on a typical phone (390×844), smaller on short screens, larger on tablets.
  const scale = Math.min(Math.max(Math.min(width / 390, height / 844), 0.8), 1.4);
  const mascotSize = Math.min(width * 0.36, height * (compact ? 0.18 : 0.22), 200);

  // Types the greeting out one letter at a time, as if Di is talking.
  const [typed, setTyped] = useState(0);
  useEffect(() => {
    if (typed >= GREETING.length) return;
    const id = setTimeout(() => setTyped((n) => n + 1), typed === 0 ? 450 : 45);
    return () => clearTimeout(id);
  }, [typed]);

  return (
    <View style={loginStyles.loginContainer}>
      <SafeAreaView style={styles.safeArea}>
        <View style={loginStyles.topBar}>
          <Pressable onPress={onBack} style={loginStyles.backBtn} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
            <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
          </Pressable>
        </View>

        <View style={styles.center}>
          <Animated.View entering={FadeIn.delay(250).duration(250)} style={styles.bubbleWrap}>
            <View style={[styles.bubble, { paddingVertical: 12 * scale, paddingHorizontal: 18 * scale }]}>
              {/* Full text reserves the bubble's final size; the typed part draws on top. */}
              <Text style={[styles.bubbleText, styles.hidden, { fontSize: 17 * scale }]}>{GREETING}</Text>
              <Text
                style={[styles.bubbleText, styles.typed, { fontSize: 17 * scale, top: 12 * scale, left: 18 * scale }]}
                accessibilityLabel={GREETING}>
                {GREETING.slice(0, typed)}
              </Text>
            </View>
            <View style={styles.tail} />
          </Animated.View>

          <Animated.View entering={FadeIn.duration(400)} style={{ marginTop: 6 }}>
            <BlinkingMascot size={mascotSize} />
          </Animated.View>
        </View>

        <Animated.View entering={FadeInUp.delay(300).duration(400)} style={styles.footer}>
          <Pressable onPress={onContinue} sound="ting" accessibilityRole="button" style={({ pressed }) => pressed && loginStyles.buttonPressed}>
            <View style={[styles.button, { paddingVertical: 16 * scale }]}>
              <Text style={[styles.buttonText, { fontSize: 15 * scale }]}>Continue</Text>
            </View>
          </Pressable>
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

const TAIL = 14;

const styles = StyleSheet.create({
  safeArea: { flex: 1, paddingBottom: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  bubbleWrap: { alignItems: 'center' },
  bubble: {
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    borderColor: COLORS.grayBorder,
    borderRadius: 16,
    maxWidth: 320,
  },
  bubbleText: { color: COLORS.navy, fontWeight: '300', textAlign: 'left' },
  hidden: { opacity: 0 },
  typed: { position: 'absolute' },
  // A bordered square turned 45° and tucked under the bubble's bottom edge.
  tail: {
    width: TAIL,
    height: TAIL,
    marginTop: -TAIL / 2 - 1,
    backgroundColor: COLORS.white,
    borderRightWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: COLORS.grayBorder,
    transform: [{ rotate: '45deg' }],
  },
  // Same width cap as the login/sign-up forms so the button never stretches on tablets.
  footer: { paddingHorizontal: 28, width: '100%', maxWidth: 520, alignSelf: 'center' },
  button: { alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: COLORS.purple },
  buttonText: { fontWeight: '700', color: COLORS.white },
});
