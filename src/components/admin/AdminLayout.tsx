import React from 'react';
import MainLayout from '@/components/layout/MainLayout';
import AdminNav, { type AdminTab } from '@/components/admin/AdminNav';
import { Tabs, TabsContent } from '@/components/ui/tabs';

interface AdminLayoutProps {
  children: React.ReactNode;
  activeTab: AdminTab;
  onTabChange: (tab: AdminTab) => void;
}

const AdminLayout = ({ children, activeTab, onTabChange }: AdminLayoutProps) => (
  <MainLayout>
    <Tabs value={activeTab} onValueChange={(value) => onTabChange(value as AdminTab)}>
      <div className="mx-auto grid w-full max-w-6xl gap-6 py-4 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-10 md:px-6 md:py-8">
        <aside className="min-w-0">
          <AdminNav />
        </aside>
        <TabsContent value={activeTab} className="mt-0 min-w-0 space-y-6">
          {children}
        </TabsContent>
      </div>
    </Tabs>
  </MainLayout>
);

export default AdminLayout;