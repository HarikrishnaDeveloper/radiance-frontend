import { Ionicons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import { router, useIsFocused, usePathname, type Href } from 'expo-router';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
  type RefObject,
} from 'react';
import { BackHandler, Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { COLORS } from '@/components/login/colors';
import { DiSays } from '@/components/onboarding/di-says';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';

// ── Persistence ─────────────────────────────────────────────────────────
const DONE_KEY = 'app_tour_done_v1';
const store = {
  get: (): Promise<string | null> =>
    Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.getItem(DONE_KEY) ?? null) : SecureStore.getItemAsync(DONE_KEY),
  set: (): Promise<void> =>
    Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.setItem(DONE_KEY, '1')) : SecureStore.setItemAsync(DONE_KEY, '1'),
};

// ── Steps ───────────────────────────────────────────────────────────────
export type TourTargetName = 'streak' | 'goal' | 'continueLearning' | 'practiceCard' | 'testsPapers' | 'leaderboardHeader';

type Step = {
  id: string;
  text: string;
  /** Tab to show for this step. */
  route: Href;
  path: string;
  target?: TourTargetName;
  /** Where Di's panel goes when the spotlight leaves no room on either side. */
  pin?: 'top' | 'bottom';
  /** Practice: play the swipe-up demo on the first subject card. */
  demo?: boolean;
};

function buildSteps(name: string): Step[] {
  return [
    { id: 'hi', route: '/', path: '/', text: `Hi ${name}! I’m Di. Let me show you around. It only takes a minute.` },
    { id: 'streak', route: '/', path: '/', target: 'streak', text: 'This is your streak. Practise every day to keep it burning. Tap it to see your calendar.' },
    { id: 'goal', route: '/', path: '/', target: 'goal', text: 'Today’s goal shows how many of your daily tasks are done. Tap it to change your goals anytime.' },
    { id: 'continue', route: '/', path: '/', target: 'continueLearning', text: 'Continue learning takes you straight back to where you stopped. One tap and you’re in!' },
    {
      id: 'practice',
      route: '/practice',
      path: '/practice',
      target: 'practiceCard',
      pin: 'top',
      demo: true,
      text: 'This is Practice. Every subject is a card. Swipe sideways to browse, and swipe a card up to see its details, like this!',
    },
    {
      id: 'tests',
      route: '/tests',
      path: '/tests',
      target: 'testsPapers',
      pin: 'top',
      text: 'In Tests you’ll find full previous-year papers. Attempt them just like the real exam, with a timer.',
    },
    {
      id: 'leaderboard',
      route: '/leaderboard',
      path: '/leaderboard',
      target: 'leaderboardHeader',
      text: 'And this is the Leaderboard. Take full tests in Exam mode to get ranked across India!',
    },
    { id: 'bye', route: '/', path: '/', text: 'That’s it, you’re ready! Let’s crack UPSC together.' },
  ];
}

// ── Context ─────────────────────────────────────────────────────────────
type TargetsApi = {
  register: (name: TourTargetName, ref: RefObject<View | null>) => () => void;
  start: (studentName: string) => void;
};
const TargetsContext = createContext<TargetsApi>({ register: () => () => undefined, start: () => undefined });
// Bumps each time the practice demo should play.
const DemoContext = createContext(0);

/** Marks a view for the tour's spotlight. Put the returned ref on a View. */
export function useTourTarget(name: TourTargetName, enabled = true) {
  const ref = useRef<View>(null);
  const { register } = useContext(TargetsContext);
  useEffect(() => (enabled ? register(name, ref) : undefined), [name, enabled, register]);
  return ref;
}

/** Starts the tour (first visit only) once `ready` and the screen is focused. */
export function useTourStart(ready: boolean, studentName: string) {
  const focused = useIsFocused();
  const { start } = useContext(TargetsContext);
  useEffect(() => {
    if (ready && focused) start(studentName);
  }, [ready, focused, studentName, start]);
}

/** Increments each time the tour wants the swipe-up demo played. */
export function useTourDemo() {
  return useContext(DemoContext);
}

type Rect = { x: number; y: number; width: number; height: number };

// Hosts the tour above the tab navigator (tab bar included), so it can switch
// tabs and measure targets in the same window they're drawn in.
export function TourProvider({ children }: PropsWithChildren) {
  const targets = useRef(new Map<TourTargetName, RefObject<View | null>>());
  const [stored, setStored] = useState<'unknown' | 'todo' | 'done'>('unknown');
  // Set when the dashboard asks to start; holds the student's first name for Di.
  const [requested, setRequested] = useState<string | null>(null);
  const [demo, setDemo] = useState(0);

  useEffect(() => {
    store.get().then((v) => setStored(v ? 'done' : 'todo'), () => setStored('done'));
  }, []);

  const api = useMemo<TargetsApi>(
    () => ({
      register: (name, ref) => {
        targets.current.set(name, ref);
        return () => {
          if (targets.current.get(name) === ref) targets.current.delete(name);
        };
      },
      start: (studentName) => setRequested((r) => r ?? (studentName.trim().split(/\s+/)[0] || 'there')),
    }),
    [],
  );

  const finish = useCallback(() => {
    setStored('done');
    store.set().catch(() => undefined);
    router.navigate('/');
  }, []);

  return (
    <TargetsContext.Provider value={api}>
      <DemoContext.Provider value={demo}>
        <View style={styles.fill}>
          {children}
          {stored === 'todo' && requested !== null && (
            <TourOverlay name={requested} targets={targets} onFinish={finish} onDemo={() => setDemo((n) => n + 1)} />
          )}
        </View>
      </DemoContext.Provider>
    </TargetsContext.Provider>
  );
}

// ── Overlay ─────────────────────────────────────────────────────────────
type OverlayProps = {
  name: string;
  targets: RefObject<Map<TourTargetName, RefObject<View | null>>>;
  onFinish: () => void;
  onDemo: () => void;
};

const MEASURE_TRIES = 25;
const RETRY_MS = 120;
const PANEL_ROOM = 210; // roughly Di + bubble + controls

function TourOverlay({ name, targets, onFinish, onDemo }: OverlayProps) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const rootRef = useRef<View>(null);
  const [index, setIndex] = useState(0);
  const [screen, setScreen] = useState({ width: 0, height: 0 });
  const [measured, setMeasured] = useState<{ step: string; rect: Rect } | null>(null);

  const steps = useMemo(() => buildSteps(name), [name]);
  const step = steps[index];
  const last = index === steps.length - 1;
  const rect = step.target && measured?.step === step.id ? measured.rect : null;

  // Show the step's tab.
  useEffect(() => {
    if (pathname !== step.path) router.navigate(step.route);
    // Only when the step changes; the user can't navigate while the overlay is up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step.id]);

  // Find the step's target relative to this overlay, retrying while the tab
  // mounts and loads; skip the step if it never shows up.
  useEffect(() => {
    if (!step.target || !screen.height) return;
    const name = step.target;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    const retry = () => {
      tries += 1;
      if (tries > MEASURE_TRIES) setIndex((i) => Math.min(i + 1, steps.length - 1));
      else timer = setTimeout(attempt, RETRY_MS);
    };
    const attempt = () => {
      const node = targets.current?.get(name)?.current;
      const root = rootRef.current;
      if (!node || !root) return retry();
      root.measureInWindow((rx, ry) => {
        node.measureInWindow((x, y, width, height) => {
          if (!width || !height) return retry();
          setMeasured({ step: step.id, rect: { x: x - rx - 6, y: y - ry - 6, width: width + 12, height: height + 12 } });
        });
      });
    };
    // Give a freshly opened tab a moment to lay out.
    timer = setTimeout(attempt, pathname === step.path ? 60 : 450);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step.id, screen.height]);

  // Practice: replay the swipe-up demo every few seconds.
  useEffect(() => {
    if (!step.demo || !rect) return;
    onDemo();
    const id = setInterval(onDemo, 3600);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step.demo, !!rect]);

  const back = () => {
    if (index > 0) setIndex((i) => i - 1);
    return true;
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', back);
    return () => sub.remove();
  });

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setScreen((s) => (s.width === width && s.height === height ? s : { width, height }));
  };

  const next = () => (last ? onFinish() : setIndex((i) => i + 1));

  const spotlit = !!step.target;
  const ready = !spotlit || !!rect;

  // Panel goes on the side of the spotlight with room; otherwise it's pinned.
  let panelPos: object = styles.panelCenter;
  if (rect) {
    const roomAbove = rect.y - insets.top;
    const roomBelow = screen.height - insets.bottom - (rect.y + rect.height);
    if (roomBelow >= PANEL_ROOM && roomBelow >= roomAbove) panelPos = { top: rect.y + rect.height + 12 };
    else if (roomAbove >= PANEL_ROOM) panelPos = { bottom: screen.height - rect.y + 12 };
    else if (step.pin === 'bottom') panelPos = { bottom: insets.bottom + 12 };
    else panelPos = { top: insets.top + 8 };
  }

  return (
    <View ref={rootRef} style={[StyleSheet.absoluteFill, styles.overlay]} onLayout={onLayout}>
      <Svg width={screen.width} height={screen.height} style={StyleSheet.absoluteFill}>
        <Path d={dimPath(screen, rect)} fill="rgba(17, 10, 33, 0.72)" fillRule="evenodd" />
      </Svg>
      {rect && <Pulse key={`pulse-${step.id}`} rect={rect} />}
      {rect && step.demo && <Finger key={`finger-${step.id}`} rect={rect} />}

      {ready && screen.height > 0 && (
        <Animated.View
          key={`panel-${step.id}`}
          entering={FadeIn.duration(260)}
          style={[
            styles.panel,
            panelPos,
            !spotlit && { paddingTop: insets.top, paddingBottom: insets.bottom },
          ]}>
          <DiSays
            key={step.id}
            text={step.text}
            layout={spotlit ? 'row' : 'stack'}
            size={spotlit ? Math.min(screen.width * 0.2, 84) : Math.min(screen.width * 0.42, 190)}
          />
          <View style={styles.controls}>
            {!last ? (
              <Pressable onPress={onFinish} hitSlop={10} accessibilityRole="button">
                <Text style={styles.skip}>Skip tour</Text>
              </Pressable>
            ) : (
              <View />
            )}
            <Text style={styles.count}>
              {index + 1}/{steps.length}
            </Text>
            <Pressable
              onPress={next}
              sound={last ? 'success' : undefined}
              accessibilityRole="button"
              style={({ pressed }) => [styles.next, pressed && { opacity: 0.85 }]}>
              <Text style={styles.nextText}>{last ? 'Let’s go' : index === 0 ? 'Show me' : 'Next'}</Text>
            </Pressable>
          </View>
        </Animated.View>
      )}
    </View>
  );
}

// Full-screen dim with a rounded-rectangle hole (even-odd fill).
function dimPath(screen: { width: number; height: number }, hole: Rect | null) {
  const outer = `M0 0H${screen.width}V${screen.height}H0Z`;
  if (!hole) return outer;
  const { x, y, width: w, height: h } = hole;
  const r = Math.min(16, w / 2, h / 2);
  return `${outer} M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
}

// A soft ring breathing around the spotlight.
function Pulse({ rect }: { rect: Rect }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withRepeat(withTiming(1, { duration: 1200, easing: Easing.out(Easing.quad) }), -1));
    return () => cancelAnimation(t);
  }, [t]);
  const style = useAnimatedStyle(() => ({ opacity: 0.9 - t.get() * 0.9, transform: [{ scale: 1 + t.get() * 0.04 }] }));
  return <Animated.View style={[styles.pulse, { left: rect.x, top: rect.y, width: rect.width, height: rect.height }, style]} />;
}

// A finger sliding up the spotlit card, in step with the demo (3.6s loop).
function Finger({ rect }: { rect: Rect }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(
      withRepeat(
        withSequence(withDelay(350, withTiming(1, { duration: 650, easing: Easing.inOut(Easing.quad) })), withDelay(2600, withTiming(0, { duration: 0 }))),
        -1,
      ),
    );
    return () => cancelAnimation(t);
  }, [t]);
  const travel = Math.min(rect.height * 0.35, 140);
  const style = useAnimatedStyle(() => ({
    opacity: t.get() > 0 && t.get() < 1 ? 1 : 0,
    transform: [{ translateY: -t.get() * travel }],
  }));
  return (
    <Animated.View style={[styles.finger, { left: rect.x + rect.width / 2 - 22, top: rect.y + rect.height * 0.62 }, style]}>
      <Ionicons name="hand-left" size={30} color={COLORS.purple} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  overlay: { zIndex: 1000, elevation: 1000 },
  panel: { position: 'absolute', left: 16, right: 16, gap: 12 },
  panelCenter: { top: 0, bottom: 0, justifyContent: 'center' },
  pulse: { position: 'absolute', borderRadius: 16, borderWidth: 2, borderColor: COLORS.white, pointerEvents: 'none' },
  finger: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  skip: { color: '#E9DDFB', fontSize: 14, fontWeight: '600' },
  count: { color: '#E9DDFB', fontSize: 13 },
  next: { backgroundColor: COLORS.purple, borderRadius: 8, paddingVertical: 11, paddingHorizontal: 22 },
  nextText: { color: COLORS.white, fontWeight: '700', fontSize: 15 },
});
