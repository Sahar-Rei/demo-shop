import { LockKeyhole } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth, type AuthState } from '../auth/context';
import { SignInPrompt } from '../components/SignInPrompt';
import { EmptyState, PageSkeleton } from '../components/ui';

/**
 * Route guard. The URL is kept while signed out, so signing in lands on the
 * requested page. This is UX only: firestore.rules enforce access to data.
 */
export function RequireAccess({
  allow,
  children,
}: {
  allow?: (auth: AuthState) => boolean;
  children: ReactNode;
}) {
  const auth = useAuth();
  if (auth.status === 'loading') return <PageSkeleton />;
  if (auth.status !== 'signed-in') return <SignInPrompt />;
  if (auth.profileError && !auth.profile) {
    return (
      <EmptyState title="Account unavailable" action={<button className="btn" onClick={auth.retryProfile}>Retry</button>}>
        {auth.profileError}
      </EmptyState>
    );
  }
  if (allow && !allow(auth)) {
    return (
      <EmptyState
        icon={<LockKeyhole aria-hidden />}
        title="403: You don’t have access to this page"
        action={<Link className="btn" to="/">Back to the store</Link>}
      >
        This area is restricted by account role.
      </EmptyState>
    );
  }
  return children;
}
