import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check for existing session on app load
    const storedUser = localStorage.getItem('hrms_user');
    if (storedUser) {
      try {
        setUser(JSON.parse(storedUser));
      } catch (e) {
        localStorage.removeItem('hrms_user');
      }
    }
    setLoading(false);
  }, []);

  const login = async (username, password) => {
    try {
      const response = await fetch('http://localhost:5000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();

      if (!response.ok) {
        return { success: false, error: data.error || 'Login failed' };
      }

      // Store user data
      const userData = {
        id: data.user.id,
        employee_id: data.user.employee_id,
        username: data.user.username,
        email: data.user.email,
        role_id: data.user.role_id,
        role_name: data.user.role_name,
        employee_name: data.user.employee_name,
        avatar_color: data.user.avatar_color,
        position: data.user.position
      };

      setUser(userData);
      localStorage.setItem('hrms_user', JSON.stringify(userData));
      
      return { success: true, user: userData };
    } catch (error) {
      return { success: false, error: 'Network error. Please try again.' };
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('hrms_user');
  };

  const updateUser = (updates) => {
    const updatedUser = { ...user, ...updates };
    setUser(updatedUser);
    localStorage.setItem('hrms_user', JSON.stringify(updatedUser));
  };

  // Role check helpers
  const isAdmin = () => user?.role_id === 1;
  const isManager = () => user?.role_id === 2;
  const isEmployee = () => user?.role_id === 3;
  const hasRole = (roleId) => user?.role_id === roleId;
  const hasAnyRole = (roleIds) => roleIds.includes(user?.role_id);

  const value = {
    user,
    loading,
    login,
    logout,
    updateUser,
    isAdmin,
    isManager,
    isEmployee,
    hasRole,
    hasAnyRole,
    isAuthenticated: !!user
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
