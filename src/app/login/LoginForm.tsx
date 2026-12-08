'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {Heading} from '@astryxdesign/core/Heading';
import {VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {APP_NAME} from '@/lib/config';
import {signIn} from './actions';

export function LoginForm({next}: {next: string}) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [hasFailed, setHasFailed] = useState(false);

  const submit = async () => {
    const result = await signIn(password);
    if (result.ok) {
      router.replace(next);
      router.refresh();
    } else {
      setHasFailed(true);
    }
  };

  return (
    <Center role="main" axis="both" padding={6} style={{minBlockSize: '100dvh'}}>
      <Card padding={8} width="100%" maxWidth={400}>
        <VStack gap={5} hAlign="stretch">
          <VStack gap={1}>
            <Heading level={2} accessibilityLevel={1}>
              {APP_NAME}
            </Heading>
            <Text color="secondary">Enter the password to open your day</Text>
          </VStack>
          <TextInput
            label="Password"
            type="password"
            autoComplete="current-password"
            hasAutoFocus
            value={password}
            onChange={value => {
              setPassword(value);
              setHasFailed(false);
            }}
            onEnter={submit}
            status={
              hasFailed
                ? {type: 'error', message: 'That password is not right'}
                : undefined
            }
          />
          <Button
            label="Sign in"
            variant="primary"
            isDisabled={password.length === 0}
            clickAction={submit}
          />
        </VStack>
      </Card>
    </Center>
  );
}
