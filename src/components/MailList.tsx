'use client';

import {Icon} from '@astryxdesign/core/Icon';
import {List, ListItem} from '@astryxdesign/core/List';
import {Text} from '@astryxdesign/core/Text';
import {Timestamp} from '@astryxdesign/core/Timestamp';
import {EnvelopeIcon, EnvelopeOpenIcon} from '@heroicons/react/24/outline';
import {TIMEZONE} from '@/lib/config';
import type {MailMessage} from '@/lib/types';

export function MailList({
  messages,
  hasSnippets = true,
}: {
  messages: MailMessage[];
  hasSnippets?: boolean;
}) {
  return (
    <List hasDividers edge="flush">
      {messages.map(message => (
        <ListItem
          key={message.id}
          href={message.url}
          target="_blank"
          rel="noopener noreferrer"
          align="first-line"
          startContent={
            message.isUnread ? (
              <Icon icon={EnvelopeIcon} size="sm" color="accent" label="Unread" />
            ) : (
              <Icon
                icon={EnvelopeOpenIcon}
                size="sm"
                color="secondary"
                label="Read"
              />
            )
          }
          label={
            <Text weight={message.isUnread ? 'medium' : undefined} maxLines={1}>
              {message.from}
            </Text>
          }
          description={
            <Text type="supporting" color="secondary" maxLines={hasSnippets ? 2 : 1}>
              {hasSnippets && message.snippet
                ? `${message.subject}: ${message.snippet}`
                : message.subject}
            </Text>
          }
          endContent={
            <Timestamp
              value={message.receivedAt}
              format="relative_short"
              timezoneID={TIMEZONE}
            />
          }
        />
      ))}
    </List>
  );
}
