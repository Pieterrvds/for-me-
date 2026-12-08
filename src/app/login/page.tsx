import type {Metadata} from 'next';
import {LoginForm} from './LoginForm';

export const metadata: Metadata = {title: 'Sign in'};

export default async function LoginPage({
  searchParams,
}: PageProps<'/login'>) {
  const {from} = await searchParams;
  // Only ever return to a path inside this app.
  const next =
    typeof from === 'string' && from.startsWith('/') && !from.startsWith('//')
      ? from
      : '/';
  return <LoginForm next={next} />;
}
