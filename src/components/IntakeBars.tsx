'use client';

import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {VStack} from '@astryxdesign/core/Stack';
import type {Intake} from '@/lib/nutrition';
import type {DayTargets} from '@/lib/types';

/** Energy and protein eaten so far, each against the day's target. */
export function IntakeBars({intake, targets}: {intake: Intake; targets: DayTargets}) {
  const isOver = intake.kcal > targets.kcal + 150;
  return (
    <VStack gap={4}>
      <ProgressBar
        label="Energy"
        value={Math.min(intake.kcal, targets.kcal)}
        max={targets.kcal}
        variant={isOver ? 'warning' : 'accent'}
        hasValueLabel
        formatValueLabel={() =>
          `${intake.kcal.toLocaleString('en-GB')} of ${targets.kcal.toLocaleString('en-GB')} kcal`
        }
      />
      <ProgressBar
        label="Protein"
        value={Math.min(intake.protein, targets.protein)}
        max={targets.protein}
        variant="neutral"
        hasValueLabel
        formatValueLabel={() => `${intake.protein} of ${targets.protein} g`}
      />
    </VStack>
  );
}
