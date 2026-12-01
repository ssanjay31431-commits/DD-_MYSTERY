import React, { createContext, useContext, useState, useEffect } from 'react';
import API from '../services/api';
import { useToast } from './ToastContext';

const AuthContext = createContext();

const isJwtExpired = (token) => {
  if (!token || typeof token !== 'string') return true;
  try {
    const parts = token.split('.');
    if (parts.length < 2) return true;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    if (payload && payload.exp) {
      return payload.exp * 1000 < Date.now();
    }
    return false;
  } catch (e) {
    return false;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  useEffect(() => {
    const storedUser = localStorage.getItem('dd_user');
    const token = localStorage.getItem('dd_token');

    if (storedUser && token) {
      if (isJwtExpired(token)) {
        console.warn('[AuthInit] Stored JWT token has expired. Clearing session.');
        localStorage.removeItem('dd_user');
        localStorage.removeItem('dd_token');
        setUser(null);
      } else {
        try {
          setUser(JSON.parse(storedUser));
        } catch (err) {
          localStorage.removeItem('dd_user');
          localStorage.removeItem('dd_token');
          setUser(null);
        }
      }
    } else {
      localStorage.removeItem('dd_user');
      localStorage.removeItem('dd_token');
      setUser(null);
    }
    setLoading(false);

    const handleAuthLogout = () => {
      setUser(null);
    };

    const handleSessionExpired = (e) => {
      setUser(null);
      const msg = e.detail?.message || 'Your session expired. Please login again.';
      addToast(msg, 'error');

      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        try {
          sessionStorage.setItem('dd_redirect_after_login', window.location.pathname + window.location.search);
        } catch (storageErr) {}
        window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
      }
    };

    window.addEventListener('auth_logout', handleAuthLogout);
    window.addEventListener('auth_session_expired', handleSessionExpired);

    return () => {
      window.removeEventListener('auth_logout', handleAuthLogout);
      window.removeEventListener('auth_session_expired', handleSessionExpired);
    };
  }, []);

  const login = async (email, password) => {
    try {
      const { data } = await API.post('/auth/login', { email, password });
      setUser(data);
      localStorage.setItem('dd_user', JSON.stringify(data));
      localStorage.setItem('dd_token', data.token);
      addToast(`Welcome back, ${data.name}! 🎁`);
      return data;
    } catch (error) {
      // Never invent a session: if the server cannot confirm the login, the user is not logged in.
      const msg = error.response?.data?.message || (!error.response ? 'Cannot reach the server. Please try again.' : 'Login failed');
      addToast(msg, 'error');
      throw new Error(msg);
    }
  };

  const register = async (userData) => {
    try {
      const { data } = await API.post('/auth/register', userData);
      setUser(data);
      localStorage.setItem('dd_user', JSON.stringify(data));
      localStorage.setItem('dd_token', data.token);
      addToast(`Account created! Welcome to DD Mystery Box, ${data.name}!`);
      return data;
    } catch (error) {
      const msg = error.response?.data?.message || (!error.response ? 'Cannot reach the server. Please try again.' : 'Registration failed');
      addToast(msg, 'error');
      throw new Error(msg);
    }
  };

  const googleLogin = async (credential) => {
    try {
      const { data } = await API.post('/auth/google', { credential });
      setUser(data);
      localStorage.setItem('dd_user', JSON.stringify(data));
      localStorage.setItem('dd_token', data.token);
      addToast(`Welcome to DD Mystery Box, ${data.name}! 🎁`);
      return data;
    } catch (error) {
      const msg = error.response?.data?.message || (!error.response ? 'Cannot reach the server. Please try again.' : 'Google authentication failed');
      addToast(msg, 'error');
      throw new Error(msg);
    }
  };

  const updateProfile = async (updates) => {
    try {
      const { data } = await API.put('/auth/profile', updates);
      // A password change returns a fresh token because older tokens are revoked.
      const token = data.token || localStorage.getItem('dd_token');
      const { token: _omit, ...profile } = data;
      const nextUser = { ...(user || {}), ...profile, token };
      setUser(nextUser);
      localStorage.setItem('dd_user', JSON.stringify(nextUser));
      if (token) localStorage.setItem('dd_token', token);
      return { success: true, user: nextUser };
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || (!error.response ? 'Cannot reach the server. Please try again.' : 'Could not update your profile')
      };
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('dd_user');
    localStorage.removeItem('dd_token');
    addToast('Logged out successfully');
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, googleLogin, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
