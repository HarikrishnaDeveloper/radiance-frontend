import { Asset } from 'expo-asset';
import { DefaultTheme, Redirect, Stack, ThemeProvider, usePathname, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { DialogHost } from '@/components/ui/dialog';
import { AuthProvider, useAuth } from '@/context/auth-context';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';

SplashScreen.preventAutoHideAsync();

// Images on the first screens a visitor sees. Loaded behind the splash so they
// don't pop in after it fades (in development they otherwise stream from Metro).
const FIRST_SCREEN_IMAGES = [
  require('../../assets/images/logo-with-text-clean.png'),
  require('../../assets/mascot/robot-open.png'),
  require('../../assets/mascot/robot-half.png'),
  require('../../assets/mascot/robot-closed.png'),
  require('../../assets/mascot/robot-mouth-shut.png'),
  require('../../assets/mascot/robot-mouth-half.png'),
];
// Don't hold the app hostage to a slow asset server.
const PRELOAD_TIMEOUT_MS = 3000;

function usePreloadedImages() {
  const [done, setDone] = useState(false);
  useEffect(() => {
    const finish = () => setDone(true);
    const timer = setTimeout(finish, PRELOAD_TIMEOUT_MS);
    Asset.loadAsync(FIRST_SCREEN_IMAGES).then(finish, finish);
    return () => clearTimeout(timer);
  }, []);
  return done;
}

function AuthGate({ children }: PropsWithChildren) {
  const { status, user } = useAuth();
  const pathname = usePathname();

  if (status === 'loading') {
    // SplashOverlay covers this until the session is restored.
    return <View style={styles.loadingScreen} />;
  }

  if (status === 'signedOut' && pathname !== '/login') {
    return <Redirect href="/login" />;
  }

  const profileIncomplete = status === 'signedIn' && !user?.profileCompleted;

  // New accounts answer Di's onboarding questions, which completes the profile.
  if (profileIncomplete && pathname !== '/onboarding') {
    return <Redirect href="/onboarding" />;
  }

  if (status === 'signedIn' && !profileIncomplete && (pathname === '/login' || pathname === '/profile-setup')) {
    return <Redirect href="/" />;
  }

  return <>{children}</>;
}

// Shown instead of a blank/red screen if any screen throws while rendering.
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={styles.errorScreen}>
      <Text style={styles.errorTitle}>Something went wrong</Text>
      <Text style={styles.errorText}>
        {__DEV__ ? error.message : 'An unexpected error occurred. Please try again.'}
      </Text>
      <Pressable onPress={retry} style={styles.errorBtn} accessibilityRole="button">
        <Text style={styles.errorBtnText}>Try again</Text>
      </Pressable>
    </View>
  );
}

function SplashOverlay() {
  const { status } = useAuth();
  const imagesReady = usePreloadedImages();
  return <AnimatedSplashOverlay ready={status !== 'loading' && imagesReady} />;
}

// The UI is designed for light backgrounds only (app.json userInterfaceStyle: "light").
export default function RootLayout() {
  return (
    // Root for gesture-handler gestures (e.g. the Practice subject carousel).
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={DefaultTheme}>
        <StatusBar style="dark" />
        <AuthProvider>
          <AuthGate>
            <Stack screenOptions={{ headerShown: false }} />
          </AuthGate>
          <DialogHost />
          <SplashOverlay />
        </AuthProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  loadingScreen: { flex: 1, backgroundColor: '#FFFFFF' },
  errorScreen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: '#FFFFFF' },
  errorTitle: { fontSize: 18, fontWeight: '700', color: '#111111', textAlign: 'center' },
  errorText: { fontSize: 14, color: '#6B6B6B', textAlign: 'center', marginTop: 8, lineHeight: 20 },
  errorBtn: { marginTop: 22, backgroundColor: '#8103FB', paddingVertical: 13, paddingHorizontal: 30, borderRadius: 8 },
  errorBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
});
