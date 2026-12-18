import React from 'react';
import { useSearchParams } from '@/lib/router-compat';
import AdminLayout from '@/components/admin/AdminLayout';
import { adminTabs, type AdminTab } from '@/components/admin/AdminNav';
import AdminUsers from '@/pages/AdminUsers';
import AdminItems from '@/pages/AdminItems';
import AdminReports from '@/pages/AdminReports';
import Analytics from '@/pages/Analytics';
import AdminCustomerSupport from '@/pages/AdminCustomerSupport';

const Admin: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const activeTab: AdminTab = adminTabs.some((tab) => tab.id === requestedTab)
    ? (requestedTab as AdminTab)
    : 'users';

  const handleTabChange = (tab: AdminTab) => {
    setSearchParams({ tab });
  };

  return (
    <AdminLayout activeTab={activeTab} onTabChange={handleTabChange}>
      {activeTab === 'users' && <AdminUsers />}
      {activeTab === 'items' && <AdminItems />}
      {activeTab === 'reports' && <AdminReports />}
      {activeTab === 'analytics' && <Analytics />}
      {activeTab === 'support' && <AdminCustomerSupport />}
    </AdminLayout>
  );
};

export default Admin;
