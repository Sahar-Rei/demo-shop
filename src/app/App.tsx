import { Suspense, lazy } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from '../auth/AuthProvider';
import { useAuth } from '../auth/context';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { Layout } from '../components/Layout';
import { ToastProvider } from '../components/toast';
import { EmptyState, PageSkeleton } from '../components/ui';
import OrdersPage from '../pages/OrdersPage';
import ProfilePage from '../pages/ProfilePage';
import StorefrontPage from '../pages/StorefrontPage';
import { RequireAccess } from '../rbac/guards';
import { CartProvider } from './cart';
import { CatalogProvider } from './catalog';

// Privileged screens are split out. This saves bytes; it is not a security boundary.
const SellerProductsPage = lazy(() => import('../pages/SellerProductsPage'));
const AdminPage = lazy(() => import('../pages/AdminPage'));

function AppRoutes() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  return (
    <ErrorBoundary key={pathname}>
      <Suspense fallback={<PageSkeleton />}>
        <Routes>
          <Route path="/" element={<StorefrontPage />} />
          {/* Keyed by user so a receipt never outlives its session. */}
          <Route path="/orders" element={<OrdersPage key={user?.uid ?? 'guest'} />} />
          <Route path="/checkout" element={<Navigate to="/orders" replace />} />
          <Route
            path="/profile"
            element={
              <RequireAccess>
                <ProfilePage />
              </RequireAccess>
            }
          />
          <Route
            path="/seller/products"
            element={
              <RequireAccess allow={(a) => a.canViewSellerArea}>
                <SellerProductsPage />
              </RequireAccess>
            }
          />
          <Route
            path="/admin"
            element={
              <RequireAccess allow={(a) => a.isAdmin}>
                <AdminPage />
              </RequireAccess>
            }
          />
          <Route
            path="*"
            element={<EmptyState title="404: Page not found" action={<Link className="btn" to="/">Back to the store</Link>} />}
          />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <CatalogProvider>
            <CartProvider>
              <Layout>
                <AppRoutes />
              </Layout>
            </CartProvider>
          </CatalogProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
