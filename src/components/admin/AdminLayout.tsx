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
    <Tabs
      value={activeTab}
      onValueChange={(value) => onTabChange(value as AdminTab)}
      className="flex h-full min-h-0 flex-col"
    >
      <div className="mx-auto flex w-full min-h-0 max-w-6xl flex-1 flex-col gap-6 py-4 md:grid md:grid-cols-[11rem_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] md:gap-10 md:px-6 md:py-8">
        <aside className="min-w-0 shrink-0 overflow-y-auto">
          <AdminNav />
        </aside>
        <TabsContent value={activeTab} className="mt-0 min-h-0 min-w-0 flex-1 space-y-6 overflow-y-auto">
          {children}
        </TabsContent>
      </div>
    </Tabs>
  </MainLayout>
);

export default AdminLayout;
