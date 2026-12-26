import { LogIn } from 'lucide-react';
import { useAuth } from '../auth/context';
import { EmptyState } from './ui';

export function SignInPrompt({ title = 'Sign in to continue' }: { title?: string }) {
  const { status, signIn, signingIn } = useAuth();
  if (status === 'unconfigured') {
    return (
      <EmptyState title="Firebase is not configured">
        Copy .env.example to .env.local, add your Firebase web app values (or set VITE_USE_EMULATORS=true)
        and restart the dev server.
      </EmptyState>
    );
  }
  return (
    <EmptyState
      title={title}
      action={
        <button className="btn btn-primary" onClick={signIn} disabled={signingIn}>
          <LogIn className="size-4" aria-hidden />
          {signingIn ? 'Opening Google…' : 'Sign in with Google'}
        </button>
      }
    />
  );
}
