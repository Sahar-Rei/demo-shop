import { TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Role } from '../rbac/constants';

const tones = {
  neutral: 'bg-stone-100 text-stone-700',
  brand: 'bg-brand-100 text-brand-700',
  amber: 'bg-amber-100 text-amber-800',
  violet: 'bg-violet-100 text-violet-800',
  red: 'bg-red-100 text-red-800',
  sky: 'bg-sky-100 text-sky-800',
} as const;

export function Badge({ tone = 'neutral', children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}

export const RoleBadge = ({ role }: { role: Role }) => (
  <Badge tone={role === 'admin' ? 'violet' : role === 'seller' ? 'brand' : 'neutral'}>{role}</Badge>
);

export const DemoBadge = () => (
  <p className="rounded-lg border border-dashed border-amber-500 bg-amber-50 px-3 py-2 text-center text-xs font-bold tracking-wide text-amber-900">
    DEMO / MVP PAYMENT — NO REAL CHARGE
  </p>
);

export function EmptyState({
  title,
  children,
  icon,
  action,
}: {
  title: string;
  children?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="card mx-auto flex max-w-md flex-col items-center gap-3 p-8 text-center">
      {icon}
      <h2 className="text-lg font-semibold">{title}</h2>
      {children && <p className="text-sm text-stone-600">{children}</p>}
      {action}
    </div>
  );
}

export function Banner({ children, onRetry }: { children: ReactNode; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      <TriangleAlert className="size-4 shrink-0" aria-hidden />
      <span className="flex-1">{children}</span>
      {onRetry && (
        <button className="btn" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export const Skeleton = ({ className = '' }: { className?: string }) => (
  <div className={`animate-pulse rounded-lg bg-stone-200 ${className}`} />
);

export function PageSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-32 w-full" />
    </div>
  );
}

export function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string | undefined;
  children: ReactNode;
}) {
  // The error sits outside <label>, so it is not part of the field's name.
  return (
    <div className="space-y-1 text-sm">
      <label className="block space-y-1">
        <span className="font-medium text-stone-700">{label}</span>
        {children}
      </label>
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
