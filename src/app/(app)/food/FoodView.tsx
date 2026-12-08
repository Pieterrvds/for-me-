'use client';

import {useRouter} from 'next/navigation';
import {Button} from '@astryxdesign/core/Button';
import {Grid} from '@astryxdesign/core/Grid';
import {Link} from '@astryxdesign/core/Link';
import {List, ListItem} from '@astryxdesign/core/List';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {removeMealAction} from '@/app/(app)/health-actions';
import {IntakeBars} from '@/components/IntakeBars';
import {MealEntry} from '@/components/MealEntry';
import {Block, PageFrame} from '@/components/PageFrame';
import {StoreState} from '@/components/StoreState';
import {dayKey, formatDayShort, formatTime, relativeDayLabel} from '@/lib/format';
import {dayTargets, intakeVerdict, isProfileComplete, sumMeals} from '@/lib/nutrition';
import {trainingSessions} from '@/lib/training';
import type {AgendaData, HealthData, Meal} from '@/lib/types';

const TIME_COLUMN = {inlineSize: '3.5rem'};

function MealRow({meal, day}: {meal: Meal; day: string}) {
  const router = useRouter();
  const remove = async () => {
    await removeMealAction(day, meal.id);
    router.refresh();
  };
  return (
    <ListItem
      startContent={
        <Text hasTabularNumbers color="secondary" style={TIME_COLUMN}>
          {formatTime(meal.at)}
        </Text>
      }
      label={<Text>{meal.name}</Text>}
      description={`Protein ${meal.protein} g, carbohydrate ${meal.carbs} g, fat ${meal.fat} g${meal.source === 'photo' ? ', from a photo' : ''}`}
      endContent={
        <HStack gap={3} vAlign="center">
          <Text hasTabularNumbers>{meal.kcal} kcal</Text>
          <Button label="Remove" variant="ghost" size="sm" clickAction={remove} />
        </HStack>
      }
    />
  );
}

export function FoodView({
  now,
  days,
  agenda,
  health,
  hasVision,
}: {
  now: string;
  /** Today first, then the days before it. */
  days: string[];
  agenda: AgendaData;
  health: HealthData;
  hasVision: boolean;
}) {
  const today = dayKey(now);
  if (health.state !== 'ready') {
    return (
      <PageFrame title="Food">
        <StoreState state={health.state} />
      </PageFrame>
    );
  }

  const sessions = trainingSessions(agenda.events);
  const profile = health.profile;
  const targetsFor = (day: string) =>
    isProfileComplete(profile)
      ? dayTargets(
          profile,
          sessions.filter(session => dayKey(session.start) === day),
          Number(day.slice(0, 4)),
        )
      : null;
  const meals = health.meals[today] ?? [];
  const intake = sumMeals(meals);
  const targets = targetsFor(today);
  const hour = Number(formatTime(now).slice(0, 2));

  return (
    <PageFrame
      title="Food"
      meta={
        targets
          ? intakeVerdict(intake, targets, hour)
          : `${intake.kcal.toLocaleString('en-GB')} kcal logged today`
      }>
      <Grid columns={{minWidth: 400, max: 2}} gap={8} align="start">
        <VStack gap={8}>
          <Block
            title="Today"
            note={
              targets && targets.trainingKcal > 0
                ? `Target includes about ${targets.trainingKcal} kcal of training`
                : undefined
            }>
            {targets ? (
              <IntakeBars intake={intake} targets={targets} />
            ) : (
              <Text color="secondary">
                Add your numbers on the <Link href="/training">Training page</Link> and the day
                gets an energy and protein target to measure against
              </Text>
            )}
          </Block>

          <Block title="Meals today">
            {meals.length === 0 ? (
              <Text color="secondary">Nothing logged yet</Text>
            ) : (
              <List hasDividers edge="flush">
                {meals.map(meal => (
                  <MealRow key={meal.id} meal={meal} day={today} />
                ))}
              </List>
            )}
          </Block>

          <Block title="Last seven days">
            <List hasDividers edge="flush">
              {days.map(day => {
                const eaten = sumMeals(health.meals[day] ?? []);
                const target = targetsFor(day);
                return (
                  <ListItem
                    key={day}
                    label={<Text>{relativeDayLabel(day, today)}</Text>}
                    description={
                      eaten.kcal === 0
                        ? 'Nothing logged'
                        : `Protein ${eaten.protein} g${target ? ` of ${target.protein} g` : ''}`
                    }
                    endContent={
                      <Text hasTabularNumbers color={eaten.kcal === 0 ? 'secondary' : 'primary'}>
                        {eaten.kcal === 0
                          ? formatDayShort(day)
                          : target
                            ? `${eaten.kcal.toLocaleString('en-GB')} of ${target.kcal.toLocaleString('en-GB')} kcal`
                            : `${eaten.kcal.toLocaleString('en-GB')} kcal`}
                      </Text>
                    }
                  />
                );
              })}
            </List>
          </Block>
        </VStack>

        <Block
          title="Add a meal"
          note={hasVision ? 'A photo fills in an estimate for you to check' : undefined}>
          <MealEntry hasVision={hasVision} />
        </Block>
      </Grid>
    </PageFrame>
  );
}
