import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Users, Flag, BarChart3, Headphones } from 'lucide-react';
import { cn } from '@/lib/utils';

const adminLinks = [
  { path: '/admin/users', label: 'Users', icon: Users },
  { path: '/admin/reports', label: 'Reports', icon: Flag },
  { path: '/analytics', label: 'Analytics', icon: BarChart3 },
  { path: '/admin-customer-support', label: 'Support', icon: Headphones },
];

const AdminNav: React.FC = () => {
  const location = useLocation();

  return (
        <nav aria-label="Admin sections" className="flex items-center gap-1 overflow-x-auto pb-4 md:sticky md:top-0 md:flex-col md:items-stretch md:overflow-visible md:pb-0">
          {adminLinks.map(({ path, label, icon: Icon }) => {
            const isActive = location.pathname === path;
            return (
              <Link
                key={path}
                to={path}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  "flex items-center gap-2 px-4 py-3 rounded-lg text-sm whitespace-nowrap transition-colors",
                  isActive
                    ? "bg-muted text-foreground font-medium"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}
        </nav>
  );
};

export default AdminNav;
