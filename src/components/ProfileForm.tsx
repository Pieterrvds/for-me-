'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Button} from '@astryxdesign/core/Button';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {saveProfileAction} from '@/app/(app)/health-actions';
import type {Profile} from '@/lib/types';

const BLANK: Profile = {
  sex: 'male',
  birthYear: 1995,
  heightCm: 180,
  weightKg: 75,
  goal: 'maintain',
  dayJob: 'mixed',
};

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
}) {
  return (
    <VStack gap={1}>
      <Text type="label">{label}</Text>
      <SegmentedControl
        label={label}
        value={value}
        onChange={next => onChange(next as T)}>
        {options.map(([option, text]) => (
          <SegmentedControlItem key={option} value={option} label={text} />
        ))}
      </SegmentedControl>
    </VStack>
  );
}

/** The few numbers the calorie and protein targets are worked out from. */
export function ProfileForm({profile}: {profile: Profile | null}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Profile>(profile ?? BLANK);
  const [message, setMessage] = useState<string | null>(null);
  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => {
    setDraft(current => ({...current, [key]: value}));
    setMessage(null);
  };

  const save = async () => {
    const result = await saveProfileAction(draft);
    if (result.ok) {
      setDraft(result.value);
      setMessage('Saved');
      router.refresh();
    } else {
      setMessage(result.message);
    }
  };

  return (
    <VStack gap={4}>
      <HStack gap={4} wrap="wrap">
        <NumberInput
          label="Weight, kg"
          value={draft.weightKg}
          min={35}
          max={250}
          step={0.1}
          onChange={value => set('weightKg', value)}
        />
        <NumberInput
          label="Height, cm"
          value={draft.heightCm}
          min={120}
          max={230}
          onChange={value => set('heightCm', value)}
        />
        <NumberInput
          label="Year of birth"
          value={draft.birthYear}
          min={1920}
          max={2015}
          onChange={value => set('birthYear', value)}
        />
      </HStack>
      <Choice
        label="Sex, for the resting-energy formula"
        value={draft.sex}
        options={[
          ['male', 'Male'],
          ['female', 'Female'],
        ]}
        onChange={value => set('sex', value)}
      />
      <Choice
        label="A normal day, sport not counted"
        value={draft.dayJob}
        options={[
          ['seated', 'Mostly seated'],
          ['mixed', 'Desk and on site'],
          ['active', 'On my feet'],
        ]}
        onChange={value => set('dayJob', value)}
      />
      <Choice
        label="Goal"
        value={draft.goal}
        options={[
          ['lose', 'Lose fat'],
          ['maintain', 'Hold weight'],
          ['gain', 'Build muscle'],
        ]}
        onChange={value => set('goal', value)}
      />
      <HStack gap={3} vAlign="center">
        <Button label="Save numbers" variant="primary" clickAction={save} />
        {message ? (
          <Text type="supporting" color="secondary">
            {message}
          </Text>
        ) : null}
      </HStack>
    </VStack>
  );
}
