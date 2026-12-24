import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { ToastContainer } from './components/ui';
import { PublicLayout } from './components/PublicLayout';
import { PortalLayout } from './components/PortalLayout';
import { AdminLayout } from './components/AdminLayout';
import { RoleGuard } from './components/RoleGuard';

import { HomePage } from './pages/HomePage';
import { ShopPage } from './pages/ShopPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartCheckoutPage } from './pages/CartCheckoutPage';
import { AuthPage } from './pages/AuthPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AboutPage, ContactPage, PoliciesPage } from './pages/InfoPages';

import { PortalDashboard } from './pages/portal/PortalDashboard';
import { PortalOrders } from './pages/portal/PortalOrders';
import { PortalLedger } from './pages/portal/PortalLedger';
import { PortalReceipts } from './pages/portal/PortalReceipts';
import { PortalPayments } from './pages/portal/PortalPayments';
import { PortalProfile } from './pages/portal/PortalProfile';
import { PortalSupport } from './pages/portal/PortalSupport';

import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminCustomers } from './pages/admin/AdminCustomers';
import { AdminLedger } from './pages/admin/AdminLedger';
import { AdminSales } from './pages/admin/AdminSales';
import { AdminPayments } from './pages/admin/AdminPayments';
import { AdminReceipts } from './pages/admin/AdminReceipts';
import { AdminOrders } from './pages/admin/AdminOrders';
import { AdminProducts } from './pages/admin/AdminProducts';
import { AdminInventory } from './pages/admin/AdminInventory';
import { AdminReports } from './pages/admin/AdminReports';
import { AdminStaff, AdminAudit } from './pages/admin/AdminStaffAudit';
import { AdminSettings } from './pages/admin/AdminSettings';

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          {/* Public Storefront */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/shop" element={<ShopPage />} />
            <Route path="/product/:id" element={<ProductDetailPage />} />
            <Route path="/cart" element={<CartCheckoutPage />} />
            <Route path="/login" element={<AuthPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/policies" element={<PoliciesPage />} />
          </Route>

          {/* Dedicated Staff & Admin Login (no self-registration) */}
          <Route path="/admin-login" element={<AdminLoginPage />} />

          {/* Private Customer Portal */}
          <Route path="/portal" element={<PortalLayout />}>
            <Route index element={<PortalDashboard />} />
            <Route path="orders" element={<PortalOrders />} />
            <Route path="ledger" element={<PortalLedger />} />
            <Route path="receipts" element={<PortalReceipts />} />
            <Route path="payments" element={<PortalPayments />} />
            <Route path="profile" element={<PortalProfile />} />
            <Route path="support" element={<PortalSupport />} />
          </Route>

          {/* Role-Based Admin Panel — every route strictly guarded by staff permissions */}
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="customers" element={<RoleGuard perms={['manage_customers']} sectionName="Customers & Support"><AdminCustomers /></RoleGuard>} />
            <Route path="ledger" element={<RoleGuard perms={['view_ledger']} sectionName="Customer Ledger"><AdminLedger /></RoleGuard>} />
            <Route path="sales" element={<RoleGuard perms={['post_sales']} sectionName="Sales / Invoices"><AdminSales /></RoleGuard>} />
            <Route path="payments" element={<RoleGuard perms={['manage_payments', 'verify_payments']} sectionName="Payment Verification"><AdminPayments /></RoleGuard>} />
            <Route path="receipts" element={<RoleGuard perms={['manage_receipts']} sectionName="Receipt Management"><AdminReceipts /></RoleGuard>} />
            <Route path="orders" element={<RoleGuard perms={['manage_orders']} sectionName="Order Management"><AdminOrders /></RoleGuard>} />
            <Route path="products" element={<RoleGuard perms={['manage_products']} sectionName="Product Catalogue"><AdminProducts /></RoleGuard>} />
            <Route path="inventory" element={<RoleGuard perms={['manage_inventory']} sectionName="Inventory / Stock"><AdminInventory /></RoleGuard>} />
            <Route path="reports" element={<RoleGuard perms={['view_reports']} sectionName="Reports & Exports"><AdminReports /></RoleGuard>} />
            <Route path="staff" element={<RoleGuard perms={['manage_staff']} sectionName="Staff & Permissions"><AdminStaff /></RoleGuard>} />
            <Route path="audit" element={<RoleGuard perms={['view_audit']} sectionName="Audit Trail"><AdminAudit /></RoleGuard>} />
            <Route path="settings" element={<RoleGuard perms={['manage_settings']} sectionName="Business Settings"><AdminSettings /></RoleGuard>} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <ToastContainer />
      </BrowserRouter>
    </AppProvider>
  );
};

export default App;
