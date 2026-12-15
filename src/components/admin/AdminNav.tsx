import React from 'react';
import { Users, Package, Flag, BarChart3, Headphones } from 'lucide-react';
import { TabsList, TabsTrigger } from '@/components/ui/tabs';

export type AdminTab = 'users' | 'items' | 'reports' | 'analytics' | 'support';

export const adminTabs = [
  { id: 'users' as const, label: 'Users', icon: Users },
  { id: 'items' as const, label: 'Items', icon: Package },
  { id: 'reports' as const, label: 'Reports', icon: Flag },
  { id: 'analytics' as const, label: 'Analytics', icon: BarChart3 },
  { id: 'support' as const, label: 'Support', icon: Headphones },
];

const AdminNav: React.FC = () => (
  <TabsList
    aria-label="Admin sections"
    className="flex h-auto w-full items-center justify-start gap-1 overflow-x-auto rounded-none bg-transparent p-0 pb-4 md:sticky md:top-0 md:flex-col md:items-stretch md:overflow-visible md:pb-0"
  >
    {adminTabs.map(({ id, label, icon: Icon }) => (
      <TabsTrigger
        key={id}
        value={id}
        className="justify-start gap-2 rounded-lg px-4 py-3 text-sm font-normal text-muted-foreground shadow-none hover:bg-muted hover:text-foreground data-[state=active]:bg-muted data-[state=active]:font-medium data-[state=active]:text-foreground data-[state=active]:shadow-none"
      >
        <Icon className="h-4 w-4" />
        {label}
      </TabsTrigger>
    ))}
  </TabsList>
);

export default AdminNav;
