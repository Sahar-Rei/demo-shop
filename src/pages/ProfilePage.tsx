import { LogOut, Package, ReceiptText, Shield, Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/context';
import { Avatar } from '../components/Layout';
import { RoleBadge } from '../components/ui';

export default function ProfilePage() {
  const { user, profile, canViewSellerArea, isAdmin, signOut } = useAuth();
  if (!user || !profile) return null;

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-semibold">Account</h1>
      <section className="card flex items-center gap-4 p-5">
        <Avatar src={user.photoURL} name={user.displayName} large />
        <div className="min-w-0 space-y-1">
          <p className="truncate font-semibold">{profile.displayName || 'Unnamed user'}</p>
          <p className="truncate text-sm text-stone-600">{profile.email}</p>
          <RoleBadge role={profile.role} />
        </div>
      </section>
      <dl className="card space-y-2 p-5 text-sm">
        <div>
          <dt className="text-stone-500">User ID</dt>
          <dd className="font-mono text-xs break-all">{user.uid}</dd>
        </div>
        <div>
          <dt className="text-stone-500">Member since</dt>
          <dd>{new Date(profile.createdAt).toLocaleDateString()}</dd>
        </div>
      </dl>
      <nav aria-label="Quick links" className="grid gap-2 sm:grid-cols-2">
        <Link className="btn" to="/">
          <Store className="size-4" aria-hidden /> Store
        </Link>
        <Link className="btn" to="/orders">
          <ReceiptText className="size-4" aria-hidden /> My orders
        </Link>
        {canViewSellerArea && (
          <Link className="btn" to="/seller/products">
            <Package className="size-4" aria-hidden /> Seller products
          </Link>
        )}
        {isAdmin && (
          <Link className="btn" to="/admin">
            <Shield className="size-4" aria-hidden /> Admin panel
          </Link>
        )}
      </nav>
      <button className="btn btn-danger w-full" onClick={signOut}>
        <LogOut className="size-4" aria-hidden /> Sign out
      </button>
    </div>
  );
}
