'use client';

import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';

export function TickerSwitch({
  symbols,
  value,
  onChange,
}: {
  symbols: string[];
  value: string;
  onChange: (symbol: string) => void;
}) {
  return (
    <SegmentedControl
      label="Ticker shown in the chart"
      value={value}
      onChange={onChange}>
      {symbols.map(symbol => (
        <SegmentedControlItem key={symbol} value={symbol} label={symbol} />
      ))}
    </SegmentedControl>
  );
}
