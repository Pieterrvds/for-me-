'use client';

import {useRouter} from 'next/navigation';
import {Button} from '@astryxdesign/core/Button';
import {List, ListItem} from '@astryxdesign/core/List';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import type {StatusDotVariant} from '@astryxdesign/core/StatusDot';
import {Table, pixel, proportional} from '@astryxdesign/core/Table';
import type {TableColumn} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import {signOut} from '@/app/login/actions';
import {Block, PageFrame} from '@/components/PageFrame';

export interface SourceRow extends Record<string, unknown> {
  id: string;
  source: string;
  status: string;
  tone: StatusDotVariant;
  next: string;
}

const columns: TableColumn<SourceRow>[] = [
  {
    key: 'source',
    header: 'Source',
    width: pixel(180),
    renderCell: row => <Text weight="medium">{row.source}</Text>,
  },
  {
    key: 'status',
    header: 'Status',
    width: pixel(160),
    renderCell: row => (
      <HStack gap={2} vAlign="center">
        <StatusDot variant={row.tone} label={row.status} />
        <Text>{row.status}</Text>
      </HStack>
    ),
  },
  {
    key: 'next',
    header: 'Detail',
    width: proportional(1),
    renderCell: row => <Text color="secondary">{row.next}</Text>,
  },
];

const STEPS = [
  {
    label: 'Market data',
    description:
      'Get a free key at alphavantage.co and set ALPHAVANTAGE_API_KEY. The free key allows 25 requests a day; this app uses about 13.',
  },
  {
    label: 'Calendar and mail',
    description:
      'Create a Google OAuth client for a desktop app, set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, run npm run google:auth, and store the token it prints as GOOGLE_REFRESH_TOKEN',
  },
  {
    label: 'Password',
    description:
      'Set APP_PASSWORD to a long passphrase. A production deployment shows no calendar or mail without it.',
  },
  {
    label: 'Your place and your tickers',
    description:
      'Set WEATHER_LAT, WEATHER_LON and WEATHER_PLACE for the forecast. Tickers and feeds are in src/lib/config.ts.',
  },
];

export function SettingsView({
  rows,
  isProtected,
}: {
  rows: SourceRow[];
  isProtected: boolean;
}) {
  const router = useRouter();
  return (
    <PageFrame
      title="Settings"
      contentWidth={960}
      meta="Where each block gets its data, and what is still to connect"
      actions={
        isProtected ? (
          <Button
            label="Sign out"
            variant="secondary"
            clickAction={async () => {
              await signOut();
              router.replace('/login');
            }}
          />
        ) : undefined
      }>
      <VStack gap={8}>
        <Block title="Sources">
          <Table<SourceRow>
            data={rows}
            columns={columns}
            idKey="id"
            density="compact"
            dividers="rows"
          />
        </Block>
        <Block title="Set-up" note="Each step is an environment variable; the README has the detail">
          <List hasDividers edge="flush" listStyle="decimal">
            {STEPS.map(step => (
              <ListItem
                key={step.label}
                label={step.label}
                align="first-line"
                description={
                  <Text type="supporting" color="secondary">
                    {step.description}
                  </Text>
                }
              />
            ))}
          </List>
        </Block>
      </VStack>
    </PageFrame>
  );
}
