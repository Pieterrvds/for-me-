import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import {betaZodOutputFormat} from '@anthropic-ai/sdk/helpers/beta/zod';
import {z} from 'zod';
import type {MealEstimate} from './types';

// A photo of a plate goes to Claude, which answers with a structured
// estimate. The photo is sent for this one request and is not stored by
// Daybook; only the numbers the user confirms are kept.

const MODEL = process.env.ANTHROPIC_MODEL ?? 'claude-opus-5-5';

export function isVisionConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

const Estimate = z.object({
  isFood: z.boolean().describe('False when the photo shows no food or drink'),
  name: z.string().describe('Short name of the meal, at most six words, in English'),
  items: z
    .array(
      z.object({
        name: z.string(),
        grams: z.number().describe('Estimated weight or volume as served, in grams'),
        kcal: z.number(),
      }),
    )
    .describe('Each distinct food or drink in the photo'),
  kcal: z.number().describe('Total energy of everything shown, in kilocalories'),
  protein: z.number().describe('Total protein in grams'),
  carbs: z.number().describe('Total carbohydrate in grams'),
  fat: z.number().describe('Total fat in grams'),
  confidence: z.enum(['low', 'medium', 'high']),
  note: z
    .string()
    .describe(
      'One sentence on what the estimate could not see: hidden fat, sauces, portion depth. Empty if nothing notable',
    ),
});

const SYSTEM = `You estimate the energy and macronutrients of a meal from one photo, for one person's private food diary.

The numbers feed a daily total that is compared with a target, so a calibrated middle estimate is what helps: across many meals, overestimates and underestimates should cancel out. Work from what is visible: identify each food, judge its portion against the plate, cutlery, hands or packaging in frame, and use typical values for that food as prepared. Count what a photo tends to hide, such as cooking fat, butter under toppings, dressings and sugar in drinks, at the amount usual for the dish. Read a nutrition label or a product name when one is visible and prefer it over a visual guess.

The diary's owner lives in Belgium, so expect Belgian, Dutch and French dishes, supermarket products from that region, and European portion sizes.

Set confidence to high only when the foods are plainly identifiable and the portion has a clear size reference; mixed dishes, stews, and anything mostly covered by sauce are medium at best. If the photo shows no food or drink, set isFood to false and the numbers to zero.`;

export type MediaType = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';

export async function estimateMeal(
  base64: string,
  mediaType: MediaType,
  hint?: string,
): Promise<MealEstimate> {
  const client = new Anthropic();
  const response = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    // If the model's safety layer declines a photo, the API retries on
    // another model in the same call rather than failing the entry.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: {effort: 'medium', format: betaZodOutputFormat(Estimate)},
    system: SYSTEM,
    messages: [
      {
        role: 'user',
        content: [
          {type: 'image', source: {type: 'base64', media_type: mediaType, data: base64}},
          {
            type: 'text',
            text: hint?.trim()
              ? `Estimate this meal. The person adds: ${hint.trim().slice(0, 300)}`
              : 'Estimate this meal.',
          },
        ],
      },
    ],
  });
  if (response.stop_reason === 'refusal') {
    throw new Error('The photo could not be analysed. Enter the meal by hand');
  }
  const estimate = response.parsed_output;
  if (!estimate) throw new Error('The estimate came back unreadable. Try the photo again');
  const whole = (value: number) => Math.max(0, Math.round(value));
  return {
    isFood: estimate.isFood,
    name: estimate.name,
    kcal: whole(estimate.kcal),
    protein: whole(estimate.protein),
    carbs: whole(estimate.carbs),
    fat: whole(estimate.fat),
    confidence: estimate.confidence,
    note: estimate.note,
    items: estimate.items.map(item => ({
      name: item.name,
      grams: whole(item.grams),
      kcal: whole(item.kcal),
    })),
  };
}

/** A sentence a person can act on, from whatever the API call threw. */
export function visionErrorMessage(error: unknown): string {
  if (error instanceof Anthropic.AuthenticationError) {
    return 'The Anthropic key was not accepted. Check ANTHROPIC_API_KEY';
  }
  if (error instanceof Anthropic.RateLimitError) {
    return 'Too many requests just now. Try again in a minute';
  }
  if (error instanceof Anthropic.BadRequestError) {
    return 'The photo was not accepted. Try a JPEG or PNG under 5 MB';
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return 'The recognition service could not be reached';
  }
  if (error instanceof Anthropic.APIError) {
    return `The recognition service answered with an error (${error.status})`;
  }
  return error instanceof Error ? error.message : 'The photo could not be analysed';
}
