import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { Easing, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { COLORS } from '@/constants/colors';
import { UI } from '@/constants/ui';
import { useAuth } from '@/context/auth-context';
import { Button } from '@/components/ui/button';
import { dialog, DialogTitle, dialogStyles } from '@/components/ui/dialog';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';

type IconName = keyof typeof Ionicons.glyphMap;
type Row = { icon: IconName; label: string; value: string | null | undefined };

function initials(name: string | null | undefined, username: string | null | undefined) {
  const source = (name ?? username ?? '').trim();
  if (!source) return '?';
  const parts = source.split(/\s+/);
  return parts.length > 1 ? `${parts[0][0]}${parts[1][0]}`.toUpperCase() : source.slice(0, 2).toUpperCase();
}

const EXAM_LABELS: Record<string, string> = { UPSC_CSE: 'UPSC CSE', GROUP_1: 'Group 1', OTHER: 'Other' };
const FOCUS_LABELS: Record<string, string> = { GS: 'GS', CSAT: 'CSAT', BOTH: 'GS & CSAT' };

const examLabel = (exam: string | null | undefined) => (exam ? (EXAM_LABELS[exam] ?? null) : null);
const focusLabel = (focus: string | null | undefined) => (focus ? (FOCUS_LABELS[focus] ?? null) : null);
const titleCase = (value: string | null | undefined) => (value ? value.charAt(0) + value.slice(1).toLowerCase() : null);

// Sections glide down into place one after another, smoothly.
const glideIn = (delay: number) => FadeInDown.delay(delay).duration(650).easing(Easing.bezier(0.22, 1, 0.36, 1));

// Profile tab: who you are and what you're preparing for, plus settings and
// log out. Edit opens a small form for name, email and state.
export default function ProfileScreen() {
  const { user, logout, completeProfile } = useAuth();
  const reduceMotion = useReducedMotion();
  const enter = (delay: number) => (reduceMotion ? undefined : glideIn(delay));

  const [editVisible, setEditVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editState, setEditState] = useState('');
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  function openEdit() {
    setEditName(user?.profile?.fullName ?? user?.name ?? '');
    setEditEmail(user?.email ?? '');
    setEditState(user?.state ?? '');
    setEditError(null);
    setEditVisible(true);
  }

  async function saveEdit() {
    const trimmedName = editName.trim();
    if (!trimmedName) {
      setEditError('Name is required');
      return;
    }
    setSaving(true);
    try {
      await completeProfile({
        fullName: trimmedName,
        email: editEmail.trim() || undefined,
        state: editState.trim() || undefined,
      });
      setEditVisible(false);
    } catch {
      setEditError('Could not save changes');
    } finally {
      setSaving(false);
    }
  }

  const displayName = user?.profile?.fullName ?? user?.name ?? user?.username ?? 'Aspirant';
  const exam = examLabel(user?.profile?.targetExam);

  const infoRows: Row[] = [
    { icon: 'call-outline', label: 'Phone', value: user?.phone },
    { icon: 'mail-outline', label: 'Email', value: user?.email },
    { icon: 'location-outline', label: 'State', value: user?.state },
  ];

  const prepRows = ([
    { icon: 'school-outline', label: 'Target exam', value: exam },
    { icon: 'calendar-outline', label: 'Target attempt', value: user?.profile?.targetAttempt },
    { icon: 'stats-chart-outline', label: 'Level', value: titleCase(user?.profile?.preparationLevel) },
    { icon: 'compass-outline', label: 'Focus', value: focusLabel(user?.profile?.preparationFocus) },
  ] as Row[]).filter((row) => row.value);

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <Animated.View entering={enter(0)} style={styles.topBar}>
            <Text style={styles.pageTitle}>Profile</Text>
            <Pressable
              onPress={openEdit}
              sound="click"
              hitSlop={8}
              style={({ pressed }) => [styles.editPill, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Edit profile">
              <Ionicons name="pencil" size={14} color={COLORS.purple} />
              <Text style={styles.editPillText}>Edit</Text>
            </Pressable>
          </Animated.View>

          {/* Who you are */}
          <Animated.View entering={enter(100)} style={styles.hero}>
            <Pressable onPress={openEdit} accessibilityRole="button" accessibilityLabel="Edit profile">
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials(displayName, user?.username)}</Text>
              </View>
              <View style={styles.avatarBadge}>
                <Ionicons name="pencil" size={12} color={COLORS.white} />
              </View>
            </Pressable>
            <Text style={styles.name} numberOfLines={2}>
              {displayName}
            </Text>
            {user?.username ? <Text style={styles.handle}>@{user.username}</Text> : null}
            {exam && (
              <View style={styles.goalChip}>
                <Ionicons name="flag" size={12} color={COLORS.purple} />
                <Text style={styles.goalChipText}>
                  {exam}
                  {user?.profile?.targetAttempt ? ` · ${user.profile.targetAttempt}` : ''}
                </Text>
              </View>
            )}
          </Animated.View>

          <Animated.View entering={enter(200)} style={styles.section}>
            <Text style={styles.sectionTitle}>Personal details</Text>
            <View style={styles.card}>
              {infoRows.map((row, i) => (
                <InfoRow key={row.label} {...row} last={i === infoRows.length - 1} onAdd={openEdit} />
              ))}
            </View>
          </Animated.View>

          {prepRows.length > 0 && (
            <Animated.View entering={enter(300)} style={styles.section}>
              <Text style={styles.sectionTitle}>Preparation</Text>
              <View style={styles.card}>
                {prepRows.map((row, i) => (
                  <InfoRow key={row.label} {...row} last={i === prepRows.length - 1} />
                ))}
              </View>
            </Animated.View>
          )}

          <Animated.View entering={enter(400)} style={styles.section}>
            <Text style={styles.sectionTitle}>More</Text>
            <View style={styles.card}>
              <Pressable
                onPress={() => router.push('/settings')}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                accessibilityRole="button"
                accessibilityLabel="App settings: text size, sound effects">
                <Ionicons name="settings-outline" size={19} color={COLORS.gray} />
                <View style={styles.flex}>
                  <Text style={styles.rowLabel}>App settings</Text>
                  <Text style={styles.rowSub}>Text size, sound effects</Text>
                </View>
                <Ionicons name="chevron-forward" size={17} color={COLORS.grayLight} />
              </Pressable>
              <Pressable
                onPress={() =>
                  dialog.alert('Log out?', 'You can log back in any time with your phone number.', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Log out', style: 'destructive', onPress: () => logout() },
                  ])
                }
                style={({ pressed }) => [styles.row, styles.rowLast, pressed && styles.rowPressed]}
                accessibilityRole="button">
                <Ionicons name="log-out-outline" size={19} color={COLORS.error} />
                <Text style={[styles.rowLabel, styles.flex, { color: COLORS.error }]}>Log out</Text>
              </Pressable>
            </View>
            {Constants.expoConfig?.version && <Text style={styles.versionText}>Radience · Version {Constants.expoConfig.version}</Text>}
          </Animated.View>
        </ScrollView>
      </SafeAreaView>

      <Modal visible={editVisible} transparent animationType="fade" onRequestClose={() => setEditVisible(false)}>
        {/* Keeps the form above the keyboard and scrollable on short phones. */}
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView contentContainerStyle={styles.modalScroll} keyboardShouldPersistTaps="handled" bounces={false}>
            <View style={styles.modalCard}>
              <View style={styles.modalHead}>
                <DialogTitle>Edit profile</DialogTitle>
                <Pressable onPress={() => setEditVisible(false)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
                  <Ionicons name="close" size={22} color={COLORS.gray} />
                </Pressable>
              </View>

              <Field icon="person-outline" label="Name" value={editName} onChangeText={setEditName} placeholder="Your name" />
              <Field
                icon="mail-outline"
                label="Email"
                value={editEmail}
                onChangeText={setEditEmail}
                placeholder="you@example.com"
                keyboardType="email-address"
              />
              <Field icon="location-outline" label="State" value={editState} onChangeText={setEditState} placeholder="Your state" />

              {editError && <Text style={styles.modalError}>{editError}</Text>}

              <View style={dialogStyles.actions}>
                <Button label="Cancel" variant="secondary" onPress={() => setEditVisible(false)} disabled={saving} style={dialogStyles.action} />
                <Button label="Save" onPress={saveEdit} loading={saving} style={dialogStyles.action} />
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

// One label/value row. An empty personal detail offers "Add" instead.
function InfoRow({
  icon,
  label,
  value,
  last,
  onAdd,
}: {
  icon: IconName;
  label: string;
  value: string | null | undefined;
  last: boolean;
  onAdd?: () => void;
}) {
  return (
    <View style={[styles.row, last && styles.rowLast]}>
      <Ionicons name={icon} size={19} color={COLORS.gray} />
      <Text style={[styles.rowLabel, styles.flex]}>{label}</Text>
      {value ? (
        <Text style={styles.rowValue} numberOfLines={1}>
          {value}
        </Text>
      ) : onAdd ? (
        <Pressable onPress={onAdd} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Add ${label.toLowerCase()}`}>
          <Text style={styles.addText}>Add</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Field({
  icon,
  label,
  keyboardType,
  ...input
}: {
  icon: IconName;
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  keyboardType?: 'email-address';
}) {
  return (
    <>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.inputWrap}>
        <Ionicons name={icon} size={17} color={COLORS.grayLight} />
        <TextInput
          {...input}
          style={styles.input}
          placeholderTextColor={COLORS.grayLight}
          keyboardType={keyboardType}
          autoCapitalize={keyboardType ? 'none' : 'words'}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: COLORS.white },
  scrollContent: { paddingBottom: 32 },

  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 12 },
  pageTitle: { fontSize: 28, fontWeight: '800', color: COLORS.navy, letterSpacing: -0.5 },
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.purpleSoft,
    borderRadius: UI.radius,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  editPillText: { fontSize: 14, fontWeight: '700', color: COLORS.purple },
  pressed: { opacity: 0.75 },

  hero: { alignItems: 'center', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 4 },
  avatar: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: COLORS.purple,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: COLORS.purpleSoft,
  },
  avatarText: { color: COLORS.white, fontSize: 30, fontWeight: '800' },
  avatarBadge: {
    position: 'absolute',
    right: 0,
    bottom: 2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.navy,
    borderWidth: 3,
    borderColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { marginTop: 14, fontSize: 21, fontWeight: '800', color: COLORS.navy, textAlign: 'center', letterSpacing: -0.3 },
  handle: { marginTop: 2, fontSize: 14, color: COLORS.gray, fontWeight: '500' },
  goalChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    backgroundColor: COLORS.purpleSoft,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: UI.radius,
  },
  goalChipText: { fontSize: 12.5, fontWeight: '700', color: COLORS.purple },

  section: { paddingHorizontal: 20, paddingTop: 24 },
  sectionTitle: { fontSize: 12, fontWeight: '800', color: COLORS.grayLight, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 2 },
  card: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.grayBorder, borderRadius: UI.radius, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.grayBorder,
  },
  rowLast: { borderBottomWidth: 0 },
  rowPressed: { backgroundColor: UI.subtle },
  rowLabel: { fontSize: 15, fontWeight: '600', color: COLORS.navy },
  rowSub: { fontSize: 12.5, color: COLORS.gray, marginTop: 1 },
  rowValue: { flexShrink: 1, maxWidth: '58%', fontSize: 14.5, color: COLORS.gray, textAlign: 'right' },
  addText: { fontSize: 14, fontWeight: '700', color: COLORS.purple },
  versionText: { textAlign: 'center', fontSize: 12, color: COLORS.grayLight, fontWeight: '500', marginTop: 18 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  modalScroll: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  // Same card as components/ui/dialog so every popup matches.
  modalCard: { width: '100%', maxWidth: 400, alignSelf: 'center', backgroundColor: COLORS.white, borderRadius: 14, padding: 22 },
  modalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  fieldLabel: { fontSize: 12.5, fontWeight: '700', color: COLORS.gray, marginBottom: 6, marginTop: 14 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderColor: COLORS.grayBorder,
    borderRadius: UI.radius,
    paddingHorizontal: 12,
  },
  input: { flex: 1, paddingVertical: 12, fontSize: 15, color: COLORS.navy },
  modalError: { color: COLORS.error, fontSize: 12.5, fontWeight: '600', marginTop: 12 },
});
