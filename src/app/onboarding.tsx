import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, { FadeIn, FadeInRight } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { COLORS } from '@/components/login/colors';
import { loginStyles } from '@/components/login/login-styles';
import { DiSays } from '@/components/onboarding/di-says';
import { GoalsEditor, type GoalDraft } from '@/components/onboarding/goals-editor';
import { OptionCard } from '@/components/onboarding/option-card';
import { Toast, type ToastData } from '@/components/toast';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import {
  DEFAULT_GOALS,
  DURATION_OPTIONS,
  FALLBACK_GOAL_LIMITS,
  INDIAN_STATES,
  REFERRAL_OPTIONS,
  attemptYearOptions,
} from '@/constants/onboarding';
import { GOAL_ORDER } from '@/constants/study-goals';
import { ApiError, useAuth } from '@/context/auth-context';
import { api } from '@/lib/api-client';
import { useBackgroundMusic } from '@/lib/music';
import { requestNotificationPermission } from '@/lib/notifications';
import type { StudyGoalType } from '@/types/api';

const STEPS = ['year', 'state', 'referral', 'duration', 'name', 'skills', 'goals', 'notify', 'done'] as const;
type Step = (typeof STEPS)[number];

// Steps where Di sits big in the middle instead of beside a question.
const STAGE_STEPS: Step[] = ['skills', 'notify', 'done'];

// Shown once after sign-up (while the profile is incomplete): Di asks a few
// friendly questions, saves the profile, suggests daily goals, asks to send
// reminders, then offers a Quick 10 warm-up or the dashboard.
export default function OnboardingScreen() {
  const { token, user, completeProfile } = useAuth();
  const { width, height } = useWindowDimensions();
  const scale = Math.min(Math.max(Math.min(width / 390, height / 844), 0.8), 1.3);
  const compact = height < 700;

  const [index, setIndex] = useState(0);
  const step = STEPS[index];

  // Soft music while Di asks the questions; it fades out on the final screen.
  useBackgroundMusic(step !== 'done');

  const [year, setYear] = useState<string | null>(null);
  const [state, setState] = useState<string | null>(null);
  const [stateQuery, setStateQuery] = useState('');
  const [referral, setReferral] = useState<string | null>(null);
  const [duration, setDuration] = useState<string | null>(null);
  const [name, setName] = useState(user?.profile?.fullName ?? user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');

  const [goals, setGoals] = useState<GoalDraft>(DEFAULT_GOALS);
  const [goalLimits, setGoalLimits] = useState(FALLBACK_GOAL_LIMITS);
  const [editingGoals, setEditingGoals] = useState(false);

  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);

  const yearOptions = useMemo(() => attemptYearOptions(), []);
  const firstName = name.trim().split(/\s+/)[0] || 'friend';

  const back = () => {
    if (index === 0 || busy) return false;
    setIndex((i) => i - 1);
    return true;
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', back);
    return () => sub.remove();
  });

  // Load the server's goal limits ahead of the goals step.
  useEffect(() => {
    if (!token) return;
    api.studyPlan(token).then((plan) => setGoalLimits(plan.limits), () => undefined);
  }, [token]);

  const next = () => setIndex((i) => Math.min(i + 1, STEPS.length - 1));

  async function saveProfile() {
    const fullName = name.trim();
    if (!fullName) {
      setToast({ type: 'error', message: 'Please tell Di your name' });
      return;
    }
    const level = DURATION_OPTIONS.find((d) => d.id === duration)?.level ?? 'BEGINNER';
    setBusy(true);
    try {
      await completeProfile({
        fullName,
        email: email.trim() || undefined,
        targetExam: 'UPSC_CSE',
        preparationFocus: 'BOTH',
        preparationLevel: level,
        targetAttempt: year,
        state: state ?? undefined,
        referralSource: referral ?? undefined,
        preparationDuration: duration ?? undefined,
      });
      next();
    } catch (e) {
      setToast({ type: 'error', message: e instanceof ApiError ? e.message : 'Could not save. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  async function saveGoals() {
    const chosen = GOAL_ORDER.filter((t) => goals[t].enabled).map((type) => ({ type, target: goals[type].target }));
    if (chosen.length === 0) {
      setToast({ type: 'error', message: 'Keep at least one goal switched on' });
      return;
    }
    if (!token) return next();
    setBusy(true);
    try {
      await api.saveStudyPlan(token, chosen);
      setEditingGoals(false);
      next();
    } catch (e) {
      setToast({ type: 'error', message: e instanceof Error ? e.message : 'Could not save your goals.' });
    } finally {
      setBusy(false);
    }
  }

  async function allowNotifications() {
    setBusy(true);
    await requestNotificationPermission();
    setBusy(false);
    next();
  }

  async function startQuick10() {
    if (!token) return;
    setBusy(true);
    try {
      const categories = await api.categories(token);
      const attempt = await api.createAttempt(token, { mode: 'CATEGORY_PRACTICE', categoryIds: categories.map((c) => c.id) });
      router.replace('/');
      router.push(`/quiz/${attempt.id}`);
    } catch {
      setBusy(false);
      setToast({ type: 'error', message: 'Could not start the quiz. Please try again.' });
    }
  }

  const updateGoal = (type: StudyGoalType, change: Partial<GoalDraft[StudyGoalType]>) =>
    setGoals((g) => ({ ...g, [type]: { ...g[type], ...change } }));

  // What Di says on each step.
  const line: Record<Step, string> = {
    year: 'First things first! Which year are you planning to attempt UPSC?',
    state: 'Lovely! Which state are you joining us from?',
    referral: 'How did you hear about Radiance?',
    duration: 'How long have you been preparing for UPSC?',
    name: 'Almost there! What should I call you?',
    skills: `Nice to meet you, ${firstName}! Don’t worry, we’ll build up your skills together, one step at a time.`,
    goals: 'Let’s set your daily goals. I’ve picked a good start for you. Tweak it anytime!',
    notify: 'Can I send you a gentle reminder each day so you never miss your practice?',
    done: `You’re all set, ${firstName}! Want to warm up with 10 quick questions?`,
  };

  const filteredStates = useMemo(() => {
    const q = stateQuery.trim().toLowerCase();
    return q ? INDIAN_STATES.filter((s) => s.toLowerCase().includes(q)) : INDIAN_STATES;
  }, [stateQuery]);

  const staged = STAGE_STEPS.includes(step);
  const smallDi = Math.min(84 * scale, width * 0.22);
  const bigDi = Math.min(width * 0.42, height * (compact ? 0.22 : 0.27), 220);

  function body() {
    switch (step) {
      case 'year':
        return yearOptions.map((c) => <OptionCard key={c.id} choice={c} selected={year === c.id} onPress={() => setYear(c.id)} scale={scale} />);
      case 'referral':
        return REFERRAL_OPTIONS.map((c) => (
          <OptionCard key={c.id} choice={c} selected={referral === c.id} onPress={() => setReferral(c.id)} scale={scale} />
        ));
      case 'duration':
        return DURATION_OPTIONS.map((c) => (
          <OptionCard key={c.id} choice={c} selected={duration === c.id} onPress={() => setDuration(c.id)} scale={scale} />
        ));
      case 'state':
        return (
          <>
            <View style={loginStyles.inputRow}>
              <Ionicons name="search" size={18} color={COLORS.purple} style={[loginStyles.inputLeadingIcon, { marginLeft: 14 }]} />
              <TextInput
                value={stateQuery}
                onChangeText={setStateQuery}
                placeholder="Search your state"
                placeholderTextColor={COLORS.grayLight}
                style={loginStyles.inputField}
              />
            </View>
            {filteredStates.map((s) => (
              <OptionCard key={s} choice={{ id: s, label: s }} selected={state === s} onPress={() => setState(s)} scale={scale} />
            ))}
            {filteredStates.length === 0 && <Text style={styles.empty}>No state matches “{stateQuery}”</Text>}
          </>
        );
      case 'name':
        return (
          <>
            <View>
              <Text style={loginStyles.fieldLabel}>Your name</Text>
              <View style={loginStyles.inputRow}>
                <Ionicons name="person-outline" size={18} color={COLORS.purple} style={[loginStyles.inputLeadingIcon, { marginLeft: 14 }]} />
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Enter your full name"
                  placeholderTextColor={COLORS.grayLight}
                  autoCapitalize="words"
                  style={loginStyles.inputField}
                />
              </View>
            </View>
            <View>
              <View style={loginStyles.labelRow}>
                <Text style={loginStyles.fieldLabel}>Email</Text>
                <Text style={styles.optional}>Optional</Text>
              </View>
              <View style={loginStyles.inputRow}>
                <Ionicons name="mail-outline" size={18} color={COLORS.purple} style={[loginStyles.inputLeadingIcon, { marginLeft: 14 }]} />
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="Enter your email address"
                  placeholderTextColor={COLORS.grayLight}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  style={loginStyles.inputField}
                />
              </View>
            </View>
          </>
        );
      case 'goals':
        return (
          <>
            <View style={styles.goalsHeader}>
              <Text style={[styles.goalsTitle, { fontSize: 15 * scale }]}>Your daily plan</Text>
              <Pressable onPress={() => setEditingGoals((v) => !v)} hitSlop={8} accessibilityRole="button">
                <Text style={loginStyles.signUpLink}>{editingGoals ? 'Done' : 'Edit goals'}</Text>
              </Pressable>
            </View>
            <GoalsEditor draft={goals} limits={goalLimits} editing={editingGoals} onChange={updateGoal} scale={scale} />
          </>
        );
      case 'notify':
        return (
          <View style={styles.notifyCard}>
            <View style={styles.notifyIcon}>
              <Ionicons name="notifications" size={20} color={COLORS.white} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.notifyTitle}>Radiance · now</Text>
              <Text style={styles.notifyText}>Di: Time for today’s practice! Keep your streak going</Text>
            </View>
          </View>
        );
      default:
        return null;
    }
  }

  // Footer button(s) for the step.
  function footer() {
    if (step === 'notify') {
      return (
        <>
          <PrimaryButton label="Allow notifications" onPress={allowNotifications} busy={busy} scale={scale} />
          <SecondaryButton label="Not now" onPress={next} disabled={busy} scale={scale} />
        </>
      );
    }
    if (step === 'done') {
      return (
        <>
          <PrimaryButton label="Quick 10" icon="flash" onPress={startQuick10} busy={busy} scale={scale} />
          <SecondaryButton label="Go to dashboard" onPress={() => router.replace('/')} disabled={busy} scale={scale} />
        </>
      );
    }
    const ready: Partial<Record<Step, boolean>> = { year: !!year, state: !!state, referral: !!referral, duration: !!duration, name: !!name.trim() };
    const onPress = step === 'name' ? saveProfile : step === 'goals' ? saveGoals : next;
    return <PrimaryButton label="Continue" onPress={onPress} busy={busy} disabled={ready[step] === false} scale={scale} />;
  }

  return (
    <View style={loginStyles.loginContainer}>
      <Toast toast={toast} onHide={() => setToast(null)} />
      <KeyboardAvoidingView style={loginStyles.flex} behavior={Platform.select({ ios: 'padding', default: undefined })}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.topBar}>
            {index > 0 ? (
              <Pressable onPress={back} style={loginStyles.backBtn} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
                <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
              </Pressable>
            ) : (
              <View style={{ width: 40 }} />
            )}
            <View style={styles.progressTrack} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: STEPS.length, now: index + 1 }}>
              <View style={[styles.progressFill, { width: `${((index + 1) / STEPS.length) * 100}%` }]} />
            </View>
          </View>

          <View style={styles.content}>
            {staged ? (
              <Animated.View key={step} entering={FadeIn.duration(300)} style={styles.stage}>
                <DiSays key={step} text={line[step]} layout="stack" size={bigDi} scale={scale} />
                <View style={{ alignSelf: 'stretch', marginTop: 20 * scale }}>{body()}</View>
              </Animated.View>
            ) : (
              <Animated.View key={step} entering={FadeInRight.duration(280)} style={loginStyles.flex}>
                <DiSays key={step} text={line[step]} size={smallDi} scale={scale} />
                <ScrollView
                  style={loginStyles.flex}
                  contentContainerStyle={[styles.options, { paddingTop: 18 * scale }]}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}>
                  {body()}
                </ScrollView>
              </Animated.View>
            )}
          </View>

          <View style={styles.footer}>{footer()}</View>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </View>
  );
}

type ButtonProps = { label: string; onPress: () => void; busy?: boolean; disabled?: boolean; scale: number; icon?: 'flash' };

function PrimaryButton({ label, onPress, busy, disabled, scale, icon }: ButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      sound="ting"
      disabled={busy || disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      style={({ pressed }) => [styles.button, styles.primary, { paddingVertical: 16 * scale }, disabled && styles.disabled, pressed && loginStyles.buttonPressed]}>
      {busy ? (
        <ActivityIndicator color={COLORS.white} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={17 * scale} color={COLORS.white} style={{ marginRight: 6 }} />}
          <Text style={[styles.buttonText, { color: COLORS.white, fontSize: 15 * scale }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

function SecondaryButton({ label, onPress, disabled, scale }: ButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [styles.button, styles.secondary, { paddingVertical: 15 * scale }, pressed && loginStyles.buttonPressed]}>
      <Text style={[styles.buttonText, { color: COLORS.purple, fontSize: 15 * scale }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, paddingBottom: 12 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  progressTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: COLORS.grayBorder, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 5, backgroundColor: COLORS.purple },
  // Same width cap as the login/sign-up forms so nothing stretches on tablets.
  content: { flex: 1, paddingHorizontal: 20, width: '100%', maxWidth: 560, alignSelf: 'center' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  options: { gap: 10, paddingBottom: 16 },
  empty: { textAlign: 'center', color: COLORS.gray, marginTop: 12 },
  optional: { fontSize: 12, color: COLORS.grayLight, marginBottom: 8 },
  goalsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  goalsTitle: { fontWeight: '700', color: COLORS.navy },
  notifyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    borderColor: COLORS.grayBorder,
  },
  notifyIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: COLORS.purple, alignItems: 'center', justifyContent: 'center' },
  notifyTitle: { fontSize: 12, color: COLORS.gray, fontWeight: '600' },
  notifyText: { fontSize: 14, color: COLORS.navy, marginTop: 2 },
  footer: { gap: 12, paddingHorizontal: 20, paddingTop: 8, width: '100%', maxWidth: 560, alignSelf: 'center' },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  primary: { backgroundColor: COLORS.purple },
  secondary: { backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.grayBorder },
  disabled: { opacity: 0.45 },
  buttonText: { fontWeight: '700' },
});
