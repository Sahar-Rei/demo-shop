import { useMemo, useState } from 'react';
import { useLiveQuery } from '../../app/useLiveQuery';
import { useAuth } from '../../auth/context';
import { ConfirmDialog } from '../../components/Dialog';
import { Avatar } from '../../components/Layout';
import { useWrite } from '../../components/useWrite';
import { Banner, PageSkeleton, RoleBadge } from '../../components/ui';
import { changeRole, watchRoleAudit, watchUsers, type UserProfile } from '../../firestore/users';
import { ROLES, type Role } from '../../rbac/constants';

type User = Omit<UserProfile, 'createdAt'>;

export function UserManager() {
  const { user: actor } = useAuth();
  const write = useWrite();
  const usersSource = useMemo(() => watchUsers(), []);
  const auditSource = useMemo(() => watchRoleAudit(), []);
  const users = useLiveQuery(usersSource);
  const audit = useLiveQuery(auditSource);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<Role | ''>('');
  const [pending, setPending] = useState<{ user: User; to: 'client' | 'seller' } | null>(null);
  if (!actor) return null;

  const needle = search.trim().toLowerCase();
  const rows = users.data
    .filter(
      (u) =>
        (!role || u.role === role) &&
        `${u.email} ${u.id} ${u.displayName}`.toLowerCase().includes(needle),
    )
    .sort((a, b) => a.email.localeCompare(b.email));
  const emailOf = (uid: string) => users.data.find((u) => u.id === uid)?.email ?? uid;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <input
          type="search"
          className="input min-w-48 flex-1"
          placeholder="Search by email, UID or name"
          aria-label="Search users"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="input !w-auto" aria-label="Role" value={role} onChange={(e) => setRole(e.target.value as Role | '')}>
          <option value="">All roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      {users.status === 'loading' && <PageSkeleton />}
      {users.status === 'error' && <Banner onRetry={users.retry}>Users could not be loaded.</Banner>}
      {users.status === 'ready' && rows.length === 0 && <p className="text-sm text-stone-600">No matching users.</p>}

      <ul className="space-y-2">
        {rows.map((u) => (
          <li key={u.id} className="card flex flex-wrap items-center gap-3 p-3">
            <Avatar src={u.photoURL} name={u.displayName} />
            <div className="min-w-0 flex-1 basis-56">
              <p className="truncate text-sm font-medium">{u.displayName || u.email}</p>
              <p className="truncate text-sm text-stone-600">{u.email}</p>
              <p className="font-mono text-xs break-all text-stone-400">{u.id}</p>
            </div>
            <RoleBadge role={u.role} />
            {u.role === 'client' && (
              <button className="btn btn-primary" onClick={() => setPending({ user: u, to: 'seller' })}>
                Promote to seller
              </button>
            )}
            {u.role === 'seller' && (
              <button className="btn" onClick={() => setPending({ user: u, to: 'client' })}>
                Demote to client
              </button>
            )}
          </li>
        ))}
      </ul>

      <details className="card p-4 text-sm">
        <summary className="cursor-pointer font-medium">Role audit log (last 20)</summary>
        <ul className="mt-2 space-y-1">
          {audit.data.length === 0 && <li className="text-stone-500">No changes yet.</li>}
          {audit.data.map((entry) => (
            <li key={entry.id} className="break-all">
              {new Date(entry.atMs).toLocaleString()}: {emailOf(entry.targetUid)} changed from {entry.from} to {entry.to}
            </li>
          ))}
        </ul>
      </details>

      {pending && (
        <ConfirmDialog
          title={pending.to === 'seller' ? 'Promote to seller?' : 'Demote to client?'}
          message={
            pending.to === 'seller'
              ? `${pending.user.email} will be able to publish and manage their own products.`
              : `${pending.user.email} will lose seller access. Existing listings stay in the store.`
          }
          confirmLabel={pending.to === 'seller' ? 'Promote' : 'Demote'}
          onClose={() => setPending(null)}
          onConfirm={() => write(changeRole(actor.uid, pending.user, pending.to), 'Role updated')}
        />
      )}
    </div>
  );
}
