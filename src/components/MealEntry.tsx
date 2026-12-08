'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Button} from '@astryxdesign/core/Button';
import {FileInput} from '@astryxdesign/core/FileInput';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {addMealAction, analysePhotoAction} from '@/app/(app)/health-actions';
import type {MealEstimate} from '@/lib/types';

interface Draft {
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

const EMPTY: Draft = {name: '', kcal: 0, protein: 0, carbs: 0, fat: 0};
/** Longest side sent for recognition; more pixels add cost, not accuracy. */
const MAX_SIDE = 1280;

/** Shrinks a phone photo to a small JPEG before it leaves the device. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, {imageOrientation: 'from-image'});
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      blob => (blob ? resolve(blob) : reject(new Error('The photo could not be read'))),
      'image/jpeg',
      0.82,
    ),
  );
}

/**
 * Adds a meal: from a photo, which fills in an estimate to check, or by
 * hand. Nothing is saved until the person confirms the numbers.
 */
export function MealEntry({hasVision}: {hasVision: boolean}) {
  const router = useRouter();
  const [photo, setPhoto] = useState<File | null>(null);
  const [isReading, setIsReading] = useState(false);
  const [estimate, setEstimate] = useState<MealEstimate | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [message, setMessage] = useState<string | null>(null);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft(current => ({...current, [key]: value}));

  const readPhoto = async (file: File | null) => {
    setPhoto(file);
    setEstimate(null);
    setMessage(null);
    if (!file) return;
    setIsReading(true);
    try {
      const form = new FormData();
      form.set('photo', new File([await shrink(file)], 'meal.jpg', {type: 'image/jpeg'}));
      if (draft.name.trim()) form.set('hint', draft.name);
      const result = await analysePhotoAction(form);
      if (!result.ok) {
        setMessage(result.message);
      } else if (!result.value.isFood) {
        setMessage('No food found in that photo. Try another, or enter the meal by hand');
      } else {
        setEstimate(result.value);
        setDraft({
          name: result.value.name,
          kcal: result.value.kcal,
          protein: result.value.protein,
          carbs: result.value.carbs,
          fat: result.value.fat,
        });
      }
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setIsReading(false);
    }
  };

  const save = async () => {
    const result = await addMealAction({
      at: new Date().toISOString(),
      ...draft,
      source: estimate ? 'photo' : 'manual',
      note: estimate?.note || undefined,
    });
    if (result.ok) {
      setPhoto(null);
      setEstimate(null);
      setDraft(EMPTY);
      setMessage(null);
      router.refresh();
    } else {
      setMessage(result.message);
    }
  };

  return (
    <VStack gap={4}>
      <FileInput
        label="Photo of the meal"
        description={
          hasVision
            ? 'Take or choose a photo. Include the whole plate, with cutlery in frame for scale'
            : 'Photo recognition is not connected yet. Enter the numbers below'
        }
        accept="image/*"
        value={photo}
        isDisabled={!hasVision}
        isLoading={isReading}
        placeholder="Take or choose a photo"
        onChange={file => readPhoto(Array.isArray(file) ? (file[0] ?? null) : file)}
      />
      {estimate ? (
        <VStack gap={1}>
          <Text type="supporting" color="secondary">
            Estimate, {estimate.confidence} confidence:{' '}
            {estimate.items
              .map(item => `${item.name} ${item.grams} g`)
              .join(', ')}
          </Text>
          {estimate.note ? (
            <Text type="supporting" color="secondary">
              {estimate.note}
            </Text>
          ) : null}
        </VStack>
      ) : null}
      <TextInput
        label="What it was"
        value={draft.name}
        onChange={value => set('name', value)}
      />
      <HStack gap={4} wrap="wrap">
        <NumberInput label="Energy, kcal" value={draft.kcal} min={0} max={6000} onChange={value => set('kcal', value)} />
        <NumberInput label="Protein, g" value={draft.protein} min={0} max={400} onChange={value => set('protein', value)} />
        <NumberInput label="Carbohydrate, g" value={draft.carbs} min={0} max={900} onChange={value => set('carbs', value)} />
        <NumberInput label="Fat, g" value={draft.fat} min={0} max={400} onChange={value => set('fat', value)} />
      </HStack>
      <HStack gap={3} vAlign="center" wrap="wrap">
        <Button
          label={estimate ? 'Save this meal' : 'Add meal'}
          variant="primary"
          isDisabled={isReading || draft.kcal <= 0 || draft.name.trim().length === 0}
          clickAction={save}
        />
        {message ? <Text type="supporting">{message}</Text> : null}
      </HStack>
    </VStack>
  );
}
