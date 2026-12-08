'use client';

import {Heading} from '@astryxdesign/core/Heading';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {dryWindow, weatherLabel} from '@/lib/format';
import type {Weather} from '@/lib/types';

function Figure({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <VStack gap={0.5}>
      <Text type="supporting" color="secondary">
        {label}
      </Text>
      <Heading level={2} accessibilityLevel={3} className="figures">
        {value}
      </Heading>
      <Text type="supporting" color="secondary">
        {note}
      </Text>
    </VStack>
  );
}

/** The next twelve hours, read for someone who has to work outside. */
export function WeatherStrip({weather}: {weather: Weather}) {
  const peakRain = Math.max(...weather.hours.map(hour => hour.rainChance));
  const peakGusts = Math.max(...weather.hours.map(hour => hour.gusts));
  const dry = dryWindow(weather.hours);
  return (
    <HStack gap={8} wrap="wrap" vAlign="start">
      <Figure
        label="Now"
        value={`${Math.round(weather.current.temperature)}°`}
        note={weatherLabel(weather.current.code)}
      />
      <Figure
        label="Rain, next 12 hours"
        value={`${peakRain}%`}
        note={dry ? `Dry from ${dry.from} to ${dry.to}` : 'No dry spell of two hours'}
      />
      <Figure
        label="Gusts, next 12 hours"
        value={`${Math.round(peakGusts)} km/h`}
        note={peakGusts >= 50 ? 'Strong for work at height' : 'Moderate'}
      />
    </HStack>
  );
}
