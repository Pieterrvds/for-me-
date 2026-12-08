'use client';

import type {ReactNode} from 'react';
import {Heading} from '@astryxdesign/core/Heading';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';

/** The frame every page shares: a pinned title bar over a scrolling body. */
export function PageFrame({
  title,
  meta,
  actions,
  end,
  contentWidth,
  children,
}: {
  title: string;
  /** One quiet line under the title: the period, or how fresh the data is. */
  meta?: ReactNode;
  actions?: ReactNode;
  end?: ReactNode;
  contentWidth?: number;
  children: ReactNode;
}) {
  return (
    <Layout
      height="fill"
      contentWidth={contentWidth}
      header={
        <LayoutHeader hasDivider>
          <HStack hAlign="between" vAlign="center" gap={4} wrap="wrap">
            <VStack gap={0.5}>
              <Heading level={3} accessibilityLevel={1}>
                {title}
              </Heading>
              {meta ? (
                <Text type="supporting" color="secondary">
                  {meta}
                </Text>
              ) : null}
            </VStack>
            {actions}
          </HStack>
        </LayoutHeader>
      }
      content={<LayoutContent padding={6}>{children}</LayoutContent>}
      end={end}
    />
  );
}

/** A titled block inside a page, with an optional link or control at its end. */
export function Block({
  title,
  note,
  action,
  children,
}: {
  title: string;
  note?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <VStack gap={3}>
      <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
        <HStack gap={2} vAlign="end" wrap="wrap">
          <Heading level={4} accessibilityLevel={2}>
            {title}
          </Heading>
          {note ? (
            <Text type="supporting" color="secondary">
              {note}
            </Text>
          ) : null}
        </HStack>
        {action}
      </HStack>
      {children}
    </VStack>
  );
}
