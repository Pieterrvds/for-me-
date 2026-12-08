'use client';

import {Grid} from '@astryxdesign/core/Grid';
import {Link} from '@astryxdesign/core/Link';
import {List, ListItem} from '@astryxdesign/core/List';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {ConnectState} from '@/components/ConnectState';
import {Figure} from '@/components/Figure';
import {Block, PageFrame} from '@/components/PageFrame';
import {ProfileForm} from '@/components/ProfileForm';
import {StoreState} from '@/components/StoreState';
import {
  addDays,
  dayKey,
  formatDayShort,
  formatTime,
  relativeDayLabel,
} from '@/lib/format';
import {dayTargets, isProfileComplete} from '@/lib/nutrition';
import {
  SPORT_LABEL,
  sessionKcal,
  trainingSessions,
  weekScheme,
  type SchemeDay,
} from '@/lib/training';
import type {AgendaData, HealthData, Profile} from '@/lib/types';

const TIME_COLUMN = {inlineSize: '6.75rem'};

function hours(minutes: number): string {
  const whole = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${whole} h` : `${whole} h ${rest} min`;
}

function DayBlock({
  day,
  today,
  profile,
}: {
  day: SchemeDay;
  today: string;
  profile: Profile | null;
}) {
  const isPast = day.key < today;
  return (
    <Block
      title={relativeDayLabel(day.key, today)}
      note={
        day.key === today || day.key === addDays(today, 1)
          ? formatDayShort(day.key)
          : undefined
      }>
      {day.sessions.length === 0 ? (
        <Text color="secondary">{isPast ? 'No training' : day.restNote}</Text>
      ) : (
        <List hasDividers edge="flush">
          {day.sessions.map(session => (
            <ListItem
              key={session.id}
              align="first-line"
              startContent={
                <Text hasTabularNumbers color="secondary" style={TIME_COLUMN}>
                  {formatTime(session.start)} – {formatTime(session.end)}
                </Text>
              }
              label={
                <Text color={isPast ? 'secondary' : 'primary'} weight="medium">
                  {session.title}
                </Text>
              }
              description={
                <VStack gap={1}>
                  <Text type="supporting" color="secondary">
                    {[SPORT_LABEL[session.sport], session.location]
                      .filter(Boolean)
                      .join(', ')}
                  </Text>
                  {isPast ? null : (
                    <>
                      <Text type="supporting">{session.focus}</Text>
                      {session.caution ? (
                        <Text type="supporting">{session.caution}</Text>
                      ) : null}
                      <Text type="supporting" color="secondary">
                        {session.fuel}
                      </Text>
                    </>
                  )}
                </VStack>
              }
              endContent={
                <Text type="supporting" color="secondary" hasTabularNumbers>
                  {isProfileComplete(profile)
                    ? `${hours(session.minutes)}, about ${sessionKcal(session, profile.weightKg)} kcal`
                    : hours(session.minutes)}
                </Text>
              }
            />
          ))}
        </List>
      )}
    </Block>
  );
}

export function TrainingView({
  now,
  agenda,
  health,
}: {
  now: string;
  agenda: AgendaData;
  health: HealthData;
}) {
  const today = dayKey(now);
  const hasAgenda = agenda.state === 'connected' || agenda.state === 'local';
  const sessions = trainingSessions(agenda.events);
  const scheme = weekScheme(sessions, today);
  const count = scheme.days.reduce((sum, day) => sum + day.sessions.length, 0);
  const profile = health.profile;
  const targets = isProfileComplete(profile)
    ? dayTargets(
        profile,
        scheme.days.find(day => day.key === today)?.sessions ?? [],
        Number(today.slice(0, 4)),
      )
    : null;

  return (
    <PageFrame
      title="Training"
      meta={
        hasAgenda
          ? `Week of ${formatDayShort(scheme.start)}, ${count} ${count === 1 ? 'session' : 'sessions'}, ${hours(scheme.totalMinutes)}`
          : undefined
      }>
      {hasAgenda ? (
        <Grid columns={{minWidth: 400, max: 2}} gap={8} align="start">
          <VStack gap={8}>
            {scheme.days.map(day => (
              <DayBlock key={day.key} day={day} today={today} profile={profile} />
            ))}
          </VStack>

          <VStack gap={8}>
            <Block
              title="Fuel today"
              note={
                targets
                  ? targets.trainingKcal > 0
                    ? `Includes about ${targets.trainingKcal} kcal of training`
                    : 'A day without training'
                  : undefined
              }
              action={<Link href="/food">Food diary</Link>}>
              {targets ? (
                <HStack gap={8} wrap="wrap" vAlign="start">
                  <Figure label="Energy" value={`${targets.kcal.toLocaleString('en-GB')} kcal`} />
                  <Figure label="Protein" value={`${targets.protein} g`} />
                  <Figure label="Carbohydrate" value={`${targets.carbs} g`} />
                  <Figure label="Fat" value={`${targets.fat} g`} />
                </HStack>
              ) : health.state === 'ready' ? (
                <Text color="secondary">
                  Fill in your numbers below and each day gets an energy and protein target
                </Text>
              ) : (
                <StoreState state={health.state} isCompact />
              )}
            </Block>

            <Block title="The week in short">
              <List hasDividers edge="flush">
                {scheme.notes.map(note => (
                  <ListItem key={note} label={<Text>{note}</Text>} />
                ))}
              </List>
            </Block>

            {health.state === 'ready' ? (
              <Block title="Your numbers" note="Kept in your private store only">
                <ProfileForm profile={profile} />
              </Block>
            ) : null}

            <Block title="How this is worked out">
              <VStack gap={2}>
                <Text type="supporting" color="secondary">
                  Sessions come from your calendars: everything in a calendar named for sport, plus
                  any event whose title names one. The notes per session are fixed rules about
                  order, recovery and timing; they never move a session.
                </Text>
                <Text type="supporting" color="secondary">
                  Energy is the Mifflin-St Jeor resting estimate, times a factor for your normal
                  day, plus each session from the Compendium of Physical Activities. Protein
                  follows the 1.4 to 2.0 g per kg the International Society of Sports Nutrition
                  advises for people who train. These are estimates: check them against the scale
                  over two to three weeks, and ask a doctor or dietitian if you have a medical
                  condition.
                </Text>
              </VStack>
            </Block>
          </VStack>
        </Grid>
      ) : (
        <ConnectState
          source="calendar"
          state={agenda.state as 'disconnected' | 'locked' | 'error'}
          detail={agenda.detail}
        />
      )}
    </PageFrame>
  );
}
