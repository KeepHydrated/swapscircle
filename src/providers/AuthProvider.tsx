
import React, { useState, useEffect } from 'react';
import { useRecordApproxLocation } from '@/hooks/useRecordApproxLocation';
import { AuthContext } from '@/context/AuthContext';
import { supabase, isSupabaseConfigured } from '@/integrations/supabase/client';
import { 
  User, 
  signUp as authSignUp, 
  signIn as authSignIn, 
  signOut as authSignOut,
  updateProfile as authUpdateProfile,
  fetchUserProfile,
  getCurrentSession
} from '@/services/authService';
import { isNewUser } from '@/utils/profileUtils';
import { mockDemoUser } from '@/data/mockDemoData';

// Clean up authentication state function to prevent auth limbo
const cleanupAuthState = () => {
  // Remove standard auth tokens
  localStorage.removeItem('supabase.auth.token');
  // Remove all Supabase auth keys from localStorage
  Object.keys(localStorage).forEach((key) => {
    if (key.startsWith('supabase.auth.') || key.includes('sb-')) {
      localStorage.removeItem(key);
    }
  });
  // Remove from sessionStorage if in use
  Object.keys(sessionStorage || {}).forEach((key) => {
    if (key.startsWith('supabase.auth.') || key.includes('sb-')) {
      sessionStorage.removeItem(key);
    }
  });
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  useRecordApproxLocation(user?.id);
  const [loading, setLoading] = useState(true);
  const supabaseConfigured = isSupabaseConfigured();

  useEffect(() => {
    // Check active session and set user
    const getSession = async () => {
      setLoading(true);
      
      if (!supabaseConfigured) {
        // Demo mode - set mock user
        setUser(mockDemoUser);
        setLoading(false);
        return;
      }
      
      try {
        const session = await getCurrentSession();
        console.log('[AUTH DEBUG] Current session user ID:', session?.user?.id);

        if (session) {
          const profileData = await fetchUserProfile(session.user.id);
          console.log('[AUTH DEBUG] Profile data from DB:', profileData);
          console.log('[AUTH DEBUG] Expected user ID:', session.user.id);

          const userObject = {
            id: session.user.id,
            email: session.user.email || '',
            // Handle null profileData with nullish coalescing and optional chaining
            name: profileData?.name ?? undefined,
            avatar_url: profileData?.avatar_url ?? undefined,
          };
          
          console.log('[DEBUG] Final user object in getSession:', userObject);
          setUser(userObject);
          
          // Only redirect new users on auth events, not on every session check
          // if (isNewUser(userObject) && window.location.pathname !== '/settings') {
          //   window.location.href = '/settings';
          // }
        }
      } finally {
        setLoading(false);
      }
    };

    // Set up auth subscription FIRST
    let authListener: { subscription: { unsubscribe: () => void } } | null = null;
    
    if (supabaseConfigured) {
      const { data } = supabase.auth.onAuthStateChange(async (event, session) => {
        if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
          if (session) {
            // Defer database operations to prevent deadlocks
            setTimeout(async () => {
              // Fetch user profile from profiles table
              const profileData = await fetchUserProfile(session.user.id);
              console.log('[DEBUG] Profile data from DB in auth change:', profileData);

              const userObject = {
                id: session.user.id,
                email: session.user.email || '',
                // Handle null profileData with nullish coalescing and optional chaining
                name: profileData?.name ?? undefined,
                avatar_url: profileData?.avatar_url ?? undefined,
              };
              
              console.log('[DEBUG] Final user object in auth change:', userObject);
              setUser(userObject);
              
              // Only redirect to settings immediately after signup, not on page refresh
              // if (event === 'SIGNED_IN' && isNewUser(userObject) && window.location.pathname !== '/settings') {
              //   window.location.href = '/settings';
              // }
            }, 0);
          }
        }
        
        if (event === 'SIGNED_OUT') {
          setUser(null);
        }
      });

      authListener = data;
    }

    // THEN check for existing session
    getSession();

    return () => {
      if (authListener) {
        authListener.subscription.unsubscribe();
      }
    };
  }, [supabaseConfigured]);

  const signUp = async (email: string, password: string, name: string) => {
    if (!supabaseConfigured) {
      // Demo mode - just set the mock user
      setUser({ ...mockDemoUser, name, email });
      return;
    }

    // Clean up existing auth state before sign up
    cleanupAuthState();
    
    try {
      // Attempt global sign out first
      await supabase.auth.signOut({ scope: 'global' });
    } catch (err) {
      // Continue even if this fails
    }
    
    await authSignUp(email, password, name);
    
    // Redirect new users to settings to complete their profile
    window.location.href = '/settings';
  };

  const signIn = async (email: string, password: string) => {
    if (!supabaseConfigured) {
      // Demo mode - just set the mock user
      setUser({ ...mockDemoUser, email });
      return;
    }

    // Clean up existing auth state before sign in
    cleanupAuthState();
    
    try {
      // Attempt global sign out first
      await supabase.auth.signOut({ scope: 'global' });
    } catch (err) {
      // Continue even if this fails
    }
    
    await authSignIn(email, password);
    
    // Force page reload
    window.location.href = '/';
  };

  const signOut = async () => {
    if (!supabaseConfigured) {
      // Demo mode - just clear the user
      setUser(null);
      return;
    }

    // Clean up auth state
    cleanupAuthState();
    
    try {
      // Attempt global sign out
      await supabase.auth.signOut({ scope: 'global' });
    } catch (err) {
      // Ignore errors
    }
    
    await authSignOut();
    
    // Force page reload for a clean state
    window.location.href = '/auth';
  };

  const updateProfile = async (data: { name?: string; avatar_url?: string }) => {
    if (!user) return;
    
    const updated = await authUpdateProfile(user.id, data);
    if (updated) {
      setUser({ ...user, ...data });
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      signUp,
      signIn,
      signOut,
      updateProfile,
      supabaseConfigured
    }}>
      {children}
    </AuthContext.Provider>
  );
};
