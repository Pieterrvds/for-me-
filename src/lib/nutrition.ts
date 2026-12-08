import type {DayTargets, Meal, Profile, TrainingSession} from './types';
import {sessionKcal} from './training';

// Estimates from published formulas, not a prescription. They are a
// starting point to compare against the scale over two or three weeks.

/** Daily life outside sport, as a multiple of resting need. */
const DAY_JOB = {seated: 1.3, mixed: 1.45, active: 1.6} as const;
const GOAL_KCAL = {lose: 0.85, maintain: 1, gain: 1.08} as const;
/** Protein in grams per kilogram, within the 1.4 to 2.0 the ISSN advises for people who train. */
const GOAL_PROTEIN = {lose: 2.0, maintain: 1.6, gain: 1.8} as const;
const FAT_SHARE = 0.3;

/** Resting energy need, Mifflin-St Jeor (1990). */
export function restingKcal(profile: Profile, year: number): number {
  const age = year - profile.birthYear;
  return (
    10 * profile.weightKg +
    6.25 * profile.heightCm -
    5 * age +
    (profile.sex === 'male' ? 5 : -161)
  );
}

export function isProfileComplete(profile: Profile | null): profile is Profile {
  return Boolean(
    profile &&
      profile.birthYear > 1900 &&
      profile.heightCm >= 120 &&
      profile.heightCm <= 230 &&
      profile.weightKg >= 35 &&
      profile.weightKg <= 250,
  );
}

/** What one day asks for, given the sessions planned on it. */
export function dayTargets(
  profile: Profile,
  sessions: TrainingSession[],
  year: number,
): DayTargets {
  const resting = restingKcal(profile, year);
  const baseKcal = resting * DAY_JOB[profile.dayJob];
  const trainingKcal = sessions.reduce(
    (sum, session) => sum + sessionKcal(session, profile.weightKg),
    0,
  );
  // A deficit never takes the day below the resting need.
  const kcal = Math.max(resting, (baseKcal + trainingKcal) * GOAL_KCAL[profile.goal]);
  const protein = profile.weightKg * GOAL_PROTEIN[profile.goal];
  const fat = (kcal * FAT_SHARE) / 9;
  const carbs = Math.max(0, (kcal - protein * 4 - fat * 9) / 4);
  return {
    kcal: Math.round(kcal / 10) * 10,
    protein: Math.round(protein),
    carbs: Math.round(carbs),
    fat: Math.round(fat),
    baseKcal: Math.round(baseKcal),
    trainingKcal,
  };
}

export interface Intake {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export function sumMeals(meals: Meal[]): Intake {
  return meals.reduce(
    (sum, meal) => ({
      kcal: sum.kcal + meal.kcal,
      protein: sum.protein + meal.protein,
      carbs: sum.carbs + meal.carbs,
      fat: sum.fat + meal.fat,
    }),
    {kcal: 0, protein: 0, carbs: 0, fat: 0},
  );
}

/** One plain sentence on where the day stands against its targets. */
export function intakeVerdict(intake: Intake, targets: DayTargets, hour: number): string {
  const kcalLeft = targets.kcal - intake.kcal;
  const proteinLeft = targets.protein - intake.protein;
  const kcal = (value: number) => Math.round(value).toLocaleString('en-GB');
  if (intake.kcal === 0) return 'Nothing logged yet today';
  if (kcalLeft < -150) {
    return `${kcal(Math.abs(kcalLeft))} kcal over today's target`;
  }
  if (hour >= 19 && kcalLeft > 600) {
    return `${kcal(kcalLeft)} kcal still open this late: a real meal, not a snack`;
  }
  if (proteinLeft > 40 && hour >= 16) {
    return `Protein is behind by ${Math.round(proteinLeft)} g. Make the next meal a protein one`;
  }
  if (Math.abs(kcalLeft) <= 150 && proteinLeft <= 15) return 'On target for the day';
  return `${kcal(Math.max(0, kcalLeft))} kcal and ${Math.max(0, Math.round(proteinLeft))} g protein to go`;
}
