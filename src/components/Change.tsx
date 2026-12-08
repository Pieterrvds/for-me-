'use client';

import {Text} from '@astryxdesign/core/Text';
import {formatPct} from '@/lib/format';

/** A signed percentage. The sign carries the meaning; the colour repeats it. */
export function Change({
  value,
  isFixedWidth = false,
}: {
  value: number | null;
  /** Reserve room for "+00.00%" so a column of these lines up on the right. */
  isFixedWidth?: boolean;
}) {
  const color =
    value === null || value === 0
      ? 'var(--color-text-secondary)'
      : value > 0
        ? 'var(--color-text-success)'
        : 'var(--color-text-error)';
  return (
    <Text
      hasTabularNumbers
      style={
        isFixedWidth
          ? {color, minInlineSize: '7ch', textAlign: 'end'}
          : {color}
      }>
      {formatPct(value)}
    </Text>
  );
}
