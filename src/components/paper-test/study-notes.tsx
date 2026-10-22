import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeInUp } from 'react-native-reanimated';

import { BlinkingMascot } from '@/components/mascot/blinking-mascot';
import { RichText } from '@/components/ui/rich-text';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';

import { PT } from './theme';

// Cards glide up from below into place, one after the other. Everything
// inside a card moves with it, so the titles and text never jump on their own.
const cardIn = (delay: number) => FadeInUp.delay(delay).duration(380).easing(Easing.out(Easing.cubic));

// Explanation + UPSC review points for one question. Both are the rich-text
// subset from lib/rich-text (headings, lists, bold, italic) written in the
// admin panel; plain review-point lines read as a bulleted cram list.
// Di presents the explanation in a soft bubble, and the review points sit on a
// sticker-style card below it.
export function StudyNotes({
  explanation,
  revisionPoints,
}: {
  explanation: string | null | undefined;
  revisionPoints: string | null | undefined;
}) {
  const hasExplanation = !!explanation?.trim();
  const hasPoints = !!revisionPoints?.trim();
  if (!hasExplanation && !hasPoints) {
    return (
      <Animated.View entering={cardIn(0)} style={[styles.card, styles.emptyCard]}>
        <BlinkingMascot size={30} />
        <Text style={styles.emptyText}>Di is still writing the explanation for this one. Check back soon!</Text>
      </Animated.View>
    );
  }

  return (
    <View style={styles.wrap}>
      {hasExplanation && (
        <Animated.View entering={cardIn(0)} style={[styles.card, styles.explainCard]}>
          <View style={styles.titleRow}>
            <BlinkingMascot size={34} />
            <View style={styles.pill}>
              <Ionicons name="bulb" size={13} color={PT.purple600} />
              <Text style={[styles.title, { color: PT.purple600 }]}>Di explains</Text>
            </View>
          </View>
          <RichText text={explanation} textStyle={styles.paragraph} accentColor={PT.purple600} />
        </Animated.View>
      )}

      {hasPoints && (
        <Animated.View entering={cardIn(hasExplanation ? 120 : 0)} style={[styles.card, styles.reviewCard]}>
          <View style={styles.titleRow}>
            <View style={styles.iconBubble}>
              <Ionicons name="sparkles" size={14} color={PT.card} />
            </View>
            <Text style={[styles.title, { color: PT.purple600 }]}>UPSC Review Points</Text>
          </View>
          <RichText text={revisionPoints} textStyle={styles.bulletText} accentColor={PT.purple600} plainLinesAsBullets />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  card: { borderRadius: UI.radius, padding: 16 },
  // A soft violet bubble, like Di's speech bubbles in onboarding.
  explainCard: { backgroundColor: PT.purple50 },
  // A white sticker with a dashed violet edge.
  reviewCard: { backgroundColor: PT.card, borderWidth: 1.5, borderColor: PT.purple400, borderStyle: 'dashed' },
  emptyCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: PT.purple50 },
  emptyText: { flex: 1, fontSize: 12.5, color: PT.ink600, fontWeight: '600' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: PT.card,
    borderRadius: 999,
    paddingVertical: 5,
    paddingHorizontal: 11,
  },
  iconBubble: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PT.purple600,
  },
  title: { fontSize: 12, fontWeight: '800', letterSpacing: 0.2 },
  paragraph: { fontSize: 13.5, lineHeight: 21, color: PT.ink600, fontWeight: '500' },
  bulletText: { fontSize: 13, lineHeight: 20, color: PT.ink900, fontWeight: '600' },
});
