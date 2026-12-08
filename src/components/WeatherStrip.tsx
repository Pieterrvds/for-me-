'use client';

import {HStack} from '@astryxdesign/core/Stack';
import {dryWindow, weatherLabel} from '@/lib/format';
import type {Weather} from '@/lib/types';
import {Figure} from './Figure';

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
