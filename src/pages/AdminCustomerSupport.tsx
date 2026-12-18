import React, { useEffect } from 'react';
import { useNavigate } from '@/lib/router-compat';
import { useAuth } from '@/context/AuthContext';
import AdminSupportChat from '@/components/chat/AdminSupportChat';

const AdminCustomerSupport = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user || user.email !== 'nadiachibri@gmail.com') {
      navigate('/');
    }
  }, [user, navigate]);

  // Don't render if user is not authorized
  if (!user || user.email !== 'nadiachibri@gmail.com') {
    return null;
  }

  return (
    <div className="h-full min-h-0 overflow-hidden bg-background">
      <div className="h-full min-h-0">
        <AdminSupportChat />
      </div>
    </div>
  );
};

export default AdminCustomerSupport;