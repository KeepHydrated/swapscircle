import React, { useEffect, useState } from 'react';
import { useSearchParams } from '@/lib/router-compat';
import AdminLayout from '@/components/admin/AdminLayout';
import { adminTabs, type AdminTab } from '@/components/admin/AdminNav';
import AdminUsers from '@/pages/AdminUsers';
import AdminItems from '@/pages/AdminItems';
import AdminReports from '@/pages/AdminReports';
import Analytics from '@/pages/Analytics';
import AdminCustomerSupport from '@/pages/AdminCustomerSupport';

const TAB_KEY = 'admin-tab';
const isAdminTab = (value: string | null): value is AdminTab => adminTabs.some((tab) => tab.id === value);

const Admin: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  // The address stays /admin on every tab; the open tab is remembered for this browser tab so a reload keeps it.
  const [activeTab, setActiveTab] = useState<AdminTab>(() => {
    if (isAdminTab(requestedTab)) return requestedTab;
    const saved = sessionStorage.getItem(TAB_KEY);
    return isAdminTab(saved) ? saved : 'users';
  });

  // Older links such as /admin?tab=reports still open their tab, then the address is tidied.
  useEffect(() => {
    if (requestedTab === null) return;
    if (isAdminTab(requestedTab)) setActiveTab(requestedTab);
    setSearchParams({}, { replace: true });
  }, [requestedTab, setSearchParams]);

  useEffect(() => {
    sessionStorage.setItem(TAB_KEY, activeTab);
  }, [activeTab]);

  const handleTabChange = (tab: AdminTab) => {
    setActiveTab(tab);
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
