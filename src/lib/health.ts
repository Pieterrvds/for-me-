import 'server-only';
import {personalDataAllowed} from './auth';
import {dayKey} from './format';
import {storeGet, storeKind, storeSet, storeUpdate} from './store';
import type {HealthData, HealthState, Meal, Profile} from './types';

// Profile and food diary. Body weight and what someone eats are health
// data: they are served under the same rule as calendar and mail, and
// live only in the private store, never in the repository.

export function healthState(): HealthState {
  if (!personalDataAllowed()) return 'locked';
  return storeKind() ? 'ready' : 'nostore';
}

const mealsKey = (day: string) => `meals:${day}`;

export async function getHealth(days: string[]): Promise<HealthData> {
  const state = healthState();
  if (state !== 'ready') return {state, profile: null, meals: {}};
  const [profile, ...lists] = await Promise.all([
    storeGet<Profile>('profile'),
    ...days.map(day => storeGet<Meal[]>(mealsKey(day))),
  ]);
  return {
    state,
    profile,
    meals: Object.fromEntries(days.map((day, index) => [day, lists[index] ?? []])),
  };
}

function requireReady(): void {
  const state = healthState();
  if (state === 'locked') throw new Error('Set APP_PASSWORD before saving personal data');
  if (state === 'nostore') throw new Error('No data store is configured');
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));

export async function saveProfile(input: Profile): Promise<Profile> {
  requireReady();
  const profile: Profile = {
    sex: input.sex === 'female' ? 'female' : 'male',
    birthYear: Math.round(clamp(input.birthYear, 1920, new Date().getFullYear() - 12)),
    heightCm: Math.round(clamp(input.heightCm, 120, 230)),
    weightKg: Math.round(clamp(input.weightKg, 35, 250) * 10) / 10,
    goal: ['lose', 'maintain', 'gain'].includes(input.goal) ? input.goal : 'maintain',
    dayJob: ['seated', 'mixed', 'active'].includes(input.dayJob) ? input.dayJob : 'mixed',
  };
  await storeSet('profile', profile);
  return profile;
}

export async function addMeal(input: Omit<Meal, 'id'>): Promise<Meal> {
  requireReady();
  const meal: Meal = {
    id: crypto.randomUUID(),
    at: input.at,
    name: input.name.trim().slice(0, 120) || 'Meal',
    kcal: Math.round(clamp(input.kcal, 0, 6000)),
    protein: Math.round(clamp(input.protein, 0, 400)),
    carbs: Math.round(clamp(input.carbs, 0, 900)),
    fat: Math.round(clamp(input.fat, 0, 400)),
    source: input.source === 'photo' ? 'photo' : 'manual',
    note: input.note?.slice(0, 300),
  };
  await storeUpdate<Meal[]>(mealsKey(dayKey(meal.at)), [], meals =>
    [...meals, meal].sort((a, b) => a.at.localeCompare(b.at)),
  );
  return meal;
}

export async function removeMeal(day: string, id: string): Promise<void> {
  requireReady();
  await storeUpdate<Meal[]>(mealsKey(day), [], meals =>
    meals.filter(meal => meal.id !== id),
  );
}
