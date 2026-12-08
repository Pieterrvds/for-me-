'use client';

import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {ConnectState} from '@/components/ConnectState';
import {MailList} from '@/components/MailList';
import {PageFrame} from '@/components/PageFrame';
import type {MailData} from '@/lib/types';

export function MailView({mail}: {mail: MailData}) {
  const isShown = mail.state === 'connected' || mail.state === 'local';
  return (
    <PageFrame
      title="Mail"
      contentWidth={960}
      meta={
        isShown
          ? `Inbox, last 7 days, ${mail.unreadCount} unread of ${mail.messages.length}`
          : undefined
      }
      actions={
        isShown ? (
          <Button
            label="Open Gmail"
            variant="secondary"
            href="https://mail.google.com/mail/u/0/#inbox"
          />
        ) : undefined
      }>
      {!isShown ? (
        <ConnectState
          source="mail"
          state={mail.state as 'disconnected' | 'locked' | 'error'}
          detail={mail.detail}
        />
      ) : mail.messages.length === 0 ? (
        <EmptyState
          title="No mail in the last 7 days"
          description="New messages in your inbox appear here"
        />
      ) : (
        <MailList messages={mail.messages} />
      )}
    </PageFrame>
  );
}
