#!/usr/bin/env node
// Makes the key pair that signs Daybook's notifications. Run it once and
// put the three lines in .env.local and on your host. A new pair means
// every device has to turn notifications on again.
import {randomBytes} from 'node:crypto';
import {generateVAPIDKeys} from 'web-push';

const keys = generateVAPIDKeys();
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${keys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${keys.privateKey}`);
console.log(`CRON_SECRET=${randomBytes(24).toString('base64url')}`);
console.log('');
console.log('Optional, an address push services may use to reach you:');
console.log('VAPID_SUBJECT=mailto:you@example.com');
