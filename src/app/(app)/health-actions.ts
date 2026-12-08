'use server';

import {revalidatePath} from 'next/cache';
import {addMeal, healthState, removeMeal, saveProfile} from '@/lib/health';
import type {Meal, MealEstimate, Profile} from '@/lib/types';
import {
  estimateMeal,
  isVisionConfigured,
  visionErrorMessage,
  type MediaType,
} from '@/lib/vision';

// Server actions behind the Training and Food pages. Each returns a plain
// result the page can show; none of them throws to the browser.

type Result<T = undefined> = {ok: true; value: T} | {ok: false; message: string};

const MEDIA_TYPES: MediaType[] = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
/** The browser shrinks photos before sending; this is a backstop. */
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

function refresh(): void {
  revalidatePath('/');
  revalidatePath('/food');
  revalidatePath('/training');
}

export async function saveProfileAction(profile: Profile): Promise<Result<Profile>> {
  try {
    const saved = await saveProfile(profile);
    refresh();
    return {ok: true, value: saved};
  } catch (error) {
    return {ok: false, message: (error as Error).message};
  }
}

export async function analysePhotoAction(form: FormData): Promise<Result<MealEstimate>> {
  if (healthState() !== 'ready') {
    return {ok: false, message: 'The food diary is not available on this deployment yet'};
  }
  if (!isVisionConfigured()) {
    return {
      ok: false,
      message: 'Photo recognition needs ANTHROPIC_API_KEY. You can still enter the meal by hand',
    };
  }
  const photo = form.get('photo');
  if (!(photo instanceof File) || photo.size === 0) {
    return {ok: false, message: 'No photo arrived. Try again'};
  }
  if (!MEDIA_TYPES.includes(photo.type as MediaType)) {
    return {ok: false, message: 'That file is not a photo this app can read'};
  }
  if (photo.size > MAX_PHOTO_BYTES) {
    return {ok: false, message: 'The photo is too large. Try again with a smaller one'};
  }
  try {
    const base64 = Buffer.from(await photo.arrayBuffer()).toString('base64');
    const hint = form.get('hint');
    const estimate = await estimateMeal(
      base64,
      photo.type as MediaType,
      typeof hint === 'string' ? hint : undefined,
    );
    return {ok: true, value: estimate};
  } catch (error) {
    return {ok: false, message: visionErrorMessage(error)};
  }
}

export async function addMealAction(meal: Omit<Meal, 'id'>): Promise<Result<Meal>> {
  try {
    const saved = await addMeal(meal);
    refresh();
    return {ok: true, value: saved};
  } catch (error) {
    return {ok: false, message: (error as Error).message};
  }
}

export async function removeMealAction(day: string, id: string): Promise<Result> {
  try {
    await removeMeal(day, id);
    refresh();
    return {ok: true, value: undefined};
  } catch (error) {
    return {ok: false, message: (error as Error).message};
  }
}
