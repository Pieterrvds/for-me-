'use client';

import {Heading} from '@astryxdesign/core/Heading';
import {VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';

/** One number with its name above and a line of context below. */
export function Figure({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <VStack gap={0.5}>
      <Text type="supporting" color="secondary">
        {label}
      </Text>
      <Heading level={2} accessibilityLevel={3} className="figures">
        {value}
      </Heading>
      {note ? (
        <Text type="supporting" color="secondary">
          {note}
        </Text>
      ) : null}
    </VStack>
  );
}
