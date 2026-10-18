import type { Ionicons } from '@expo/vector-icons';

import type { StudyGoalType } from '@/types/api';

export type Choice<T extends string = string> = {
  id: T;
  label: string;
  subtitle?: string;
  icon?: keyof typeof Ionicons.glyphMap;
};

// Saved as UserProfile.referralSource.
export const REFERRAL_OPTIONS: Choice[] = [
  { id: 'INSTAGRAM_FACEBOOK', label: 'Instagram / Facebook', icon: 'logo-instagram' },
  { id: 'FRIENDS', label: 'Friends', icon: 'people' },
  { id: 'GOOGLE', label: 'Google search', icon: 'logo-google' },
  { id: 'OTHER', label: 'Other', icon: 'ellipsis-horizontal' },
];

// Saved as UserProfile.preparationDuration; `level` fills the existing
// preparationLevel field.
export const DURATION_OPTIONS: (Choice & { level: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' })[] = [
  { id: 'NEW', label: 'I’m a new beginner', subtitle: 'Just getting started', icon: 'leaf', level: 'BEGINNER' },
  { id: 'UNDER_1_YEAR', label: 'Since the last 1 year', subtitle: 'Building my basics', icon: 'trending-up', level: 'INTERMEDIATE' },
  { id: 'ONE_TO_THREE_YEARS', label: '1 – 3 years', subtitle: 'Practising regularly', icon: 'barbell', level: 'INTERMEDIATE' },
  { id: 'OVER_3_YEARS', label: 'Above 3 years', subtitle: 'Seasoned aspirant', icon: 'trophy', level: 'ADVANCED' },
];

export const NOT_DECIDED = 'Not decided';

// The next three prelims years (the current one too, until its prelims in
// late May is over), plus "not decided".
export function attemptYearOptions(now = new Date()): Choice[] {
  const first = now.getMonth() >= 5 ? now.getFullYear() + 1 : now.getFullYear();
  const years = [first, first + 1, first + 2].map((y) => {
    const away = y - now.getFullYear();
    const subtitle = away <= 0 ? 'This year' : away === 1 ? 'Next year' : `In ${away} years`;
    return { id: String(y), label: `UPSC ${y}`, subtitle, icon: 'calendar' as const };
  });
  return [...years, { id: NOT_DECIDED, label: 'Not decided yet', subtitle: 'Still exploring', icon: 'help-circle' }];
}

export const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
  'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
  'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  // Union territories
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi',
  'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
];

// The plan suggested on the daily-goals step; the student can edit it there.
export const DEFAULT_GOALS: Record<StudyGoalType, { enabled: boolean; target: number }> = {
  STAGES: { enabled: true, target: 2 },
  QUESTIONS: { enabled: true, target: 30 },
  DAILY_CHALLENGE: { enabled: true, target: 1 },
  FULL_TEST: { enabled: false, target: 1 },
};

// Used until the server's limits arrive (mirrors the backend's GOAL_LIMITS).
export const FALLBACK_GOAL_LIMITS: Record<StudyGoalType, { min: number; max: number }> = {
  STAGES: { min: 1, max: 10 },
  QUESTIONS: { min: 10, max: 300 },
  DAILY_CHALLENGE: { min: 1, max: 1 },
  FULL_TEST: { min: 1, max: 3 },
};
