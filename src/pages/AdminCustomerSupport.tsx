import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import AdminSupportChat from '@/components/chat/AdminSupportChat';
import AdminLayout from '@/components/admin/AdminLayout';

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
    <AdminLayout>
      <div className="bg-background">
        <div>
          <AdminSupportChat />
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminCustomerSupport;