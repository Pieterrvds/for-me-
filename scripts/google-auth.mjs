#!/usr/bin/env node
// One-time sign-in that prints a Google refresh token for Daybook.
//
//   GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=... npm run google:auth
//
// or put the two values in .env.local first. Run it on your own computer:
// it opens a Google consent page and listens on 127.0.0.1 for the answer.
// Calendar and mail are read-only scopes, so Daybook can never change an
// event or send, move or delete mail. Tasks is read and write: that is what
// lets a task ticked in Daybook be ticked in Google.

import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {spawn} from 'node:child_process';

const SCOPES = [
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/tasks',
];

/** Minimal KEY=value reader, so the script needs no dependency. */
function readEnvFile(file) {
  if (!existsSync(file)) return {};
  const values = {};
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match) values[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
  return values;
}

const fileEnv = readEnvFile('.env.local');
const clientId = process.env.GOOGLE_CLIENT_ID || fileEnv.GOOGLE_CLIENT_ID;
const clientSecret =
  process.env.GOOGLE_CLIENT_SECRET || fileEnv.GOOGLE_CLIENT_SECRET;

if (!clientId || !clientSecret) {
  console.error(
    'Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET first, in the shell or in .env.local.\n' +
      'They come from a Google Cloud OAuth client of type "Desktop app". The README has the steps.',
  );
  process.exit(1);
}

const state = randomBytes(16).toString('hex');

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');
  if (url.pathname !== '/callback') {
    res.writeHead(404).end();
    return;
  }
  const finish = (status, text) => {
    res.writeHead(status, {'content-type': 'text/plain; charset=utf-8'});
    res.end(text);
    server.close();
  };
  if (url.searchParams.get('state') !== state) {
    finish(400, 'The answer did not match this sign-in. Run the script again.');
    console.error('State mismatch. Nothing was saved.');
    process.exitCode = 1;
    return;
  }
  const code = url.searchParams.get('code');
  if (!code) {
    finish(400, 'Google sent no code. You can close this tab.');
    console.error(`Sign-in was not completed: ${url.searchParams.get('error') ?? 'no code'}`);
    process.exitCode = 1;
    return;
  }
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  const body = await tokenRes.json();
  if (!tokenRes.ok || !body.refresh_token) {
    finish(500, 'Google returned no refresh token. Look at the terminal.');
    console.error(
      'No refresh token came back:',
      body.error_description ?? body.error ?? tokenRes.status,
      '\nIf you signed in before, remove Daybook at https://myaccount.google.com/permissions and run this again.',
    );
    process.exitCode = 1;
    return;
  }
  finish(200, 'Daybook is connected. You can close this tab and go back to the terminal.');
  console.log('\nAdd this line to .env.local, and to the environment variables of your host:\n');
  console.log(`GOOGLE_REFRESH_TOKEN=${body.refresh_token}\n`);
  console.log(
    'Keep it secret: it reads your calendar and your mail.\n' +
      'If the OAuth consent screen is still in "Testing", Google ends this token after 7 days.\n' +
      'Set the publishing status to "In production" to make it last.',
  );
});

let redirectUri = '';

server.listen(0, '127.0.0.1', () => {
  const {port} = server.address();
  redirectUri = `http://127.0.0.1:${port}/callback`;
  const consent = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  consent.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: SCOPES.join(' '),
    access_type: 'offline',
    prompt: 'consent',
    state,
  }).toString();

  console.log('Open this address in your browser and sign in:\n');
  console.log(`${consent}\n`);
  const opener =
    process.platform === 'darwin'
      ? ['open', [consent.href]]
      : process.platform === 'win32'
        ? ['cmd', ['/c', 'start', '', consent.href.replace(/&/g, '^&')]]
        : ['xdg-open', [consent.href]];
  try {
    spawn(opener[0], opener[1], {stdio: 'ignore', detached: true})
      .on('error', () => {})
      .unref();
  } catch {
    // No browser opener here; the printed address is enough.
  }
});
