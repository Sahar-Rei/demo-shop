import { useSearchParams } from 'react-router-dom';
import { CatalogManager } from './admin/CatalogManager';
import { UserManager } from './admin/UserManager';

const TABS = [
  { id: 'catalog', label: 'API & catalog' },
  { id: 'users', label: 'Users & roles' },
] as const;

export default function AdminPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'users' ? 'users' : 'catalog';

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Admin panel</h1>
      <div className="flex gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`btn ${tab === t.id ? 'btn-primary' : ''}`}
            aria-pressed={tab === t.id}
            onClick={() => setParams({ tab: t.id }, { replace: true })}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'catalog' ? <CatalogManager /> : <UserManager />}
    </div>
  );
}
