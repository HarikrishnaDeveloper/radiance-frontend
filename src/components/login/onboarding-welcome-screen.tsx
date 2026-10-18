import { Image } from 'expo-image';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BlinkingMascot } from '@/components/mascot/blinking-mascot';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';

import { COLORS } from './colors';
import { loginStyles } from './login-styles';

const LOGO_ASPECT = 900 / 212; // width / height of logo-with-text-clean.png

type Props = {
  onGetStarted: () => void;
  onHaveAccount: () => void;
};

// First screen a signed-out user sees: the mascot, the logo and the two ways
// in (new user → sign up, returning user → login), styled like the login flow.
// Sizes follow the window so it fits small phones, tablets and landscape.
export function OnboardingWelcomeScreen({ onGetStarted, onHaveAccount }: Props) {
  const { height, width } = useWindowDimensions();
  const landscape = width > height;
  const compact = height < 700;
  // 1 on a typical phone (390×844), smaller on short screens, larger on tablets.
  const scale = Math.min(Math.max(Math.min(width / 390, height / 844), 0.8), 1.4);

  const mascotSize = landscape
    ? Math.min(width * 0.22, height * 0.4, 220)
    : Math.min(width * 0.42, height * (compact ? 0.2 : 0.25), 220);
  const logoWidth = Math.min(landscape ? width * 0.18 : width * 0.32, 160);

  return (
    <View style={loginStyles.loginContainer}>
      <SafeAreaView style={[styles.safeArea, landscape && styles.row]}>
        <Animated.View entering={FadeIn.duration(400)} style={styles.hero}>
          <Image
            source={require('../../../assets/images/logo-with-text-clean.png')}
            style={{ width: logoWidth, height: logoWidth / LOGO_ASPECT, marginTop: (compact ? 8 : 16) * scale }}
            contentFit="contain"
            accessibilityLabel="Radiance"
          />
          <View style={styles.mascotArea}>
            <BlinkingMascot size={mascotSize} />
            <Text style={[styles.tagline, { fontSize: 14 * scale }]}>Don’t just study, apply it.</Text>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInUp.duration(400)} style={[styles.content, landscape && styles.contentLandscape]}>
          <View style={[styles.actions, { marginTop: (compact || landscape ? 16 : 24) * scale }]}>
            <Pressable onPress={onGetStarted} accessibilityRole="button" style={({ pressed }) => pressed && loginStyles.buttonPressed}>
              <View style={[styles.button, styles.primary, { paddingVertical: 16 * scale }]}>
                <Text style={[styles.buttonText, { color: COLORS.white, fontSize: 15 * scale }]}>Get Started</Text>
              </View>
            </Pressable>

            <Pressable onPress={onHaveAccount} accessibilityRole="button" style={({ pressed }) => pressed && loginStyles.buttonPressed}>
              <View style={[styles.button, styles.secondary, { paddingVertical: 15 * scale }]}>
                <Text style={[styles.buttonText, { color: COLORS.purple, fontSize: 15 * scale }]}>I already have an account</Text>
              </View>
            </Pressable>
          </View>
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, paddingVertical: 16 },
  row: { flexDirection: 'row', alignItems: 'center' },
  // Logo pinned to the top; mascot + quote centred in the space below it.
  hero: { flex: 1, alignItems: 'center' },
  mascotArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // Same width cap as the login/sign-up forms so buttons never stretch on tablets.
  content: { paddingHorizontal: 28, width: '100%', maxWidth: 520, alignSelf: 'center' },
  contentLandscape: { flex: 1, width: undefined },
  tagline: { color: COLORS.gray, textAlign: 'center', fontWeight: '500', marginTop: 5 },
  actions: { gap: 12 },
  button: { alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  primary: { backgroundColor: COLORS.purple },
  secondary: { backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.grayBorder },
  buttonText: { fontWeight: '700' },
});
