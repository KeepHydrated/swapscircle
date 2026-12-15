import React from 'react';
import MainLayout from '@/components/layout/MainLayout';
import AdminNav from '@/components/admin/AdminNav';

const AdminLayout = ({ children }: { children: React.ReactNode }) => (
  <MainLayout>
    <div className="mx-auto grid w-full max-w-6xl gap-6 py-4 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-10 md:px-6 md:py-8">
      <aside className="min-w-0 md:self-start">
        <AdminNav />
      </aside>
      <div className="min-w-0 space-y-6">{children}</div>
    </div>
  </MainLayout>
);

export default AdminLayout;