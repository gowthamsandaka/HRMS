import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Dashboard from './pages/Dashboard';
import Employees from './pages/Employees';
import Organization from './pages/Organization';
import LeaveManagement from './pages/LeaveManagement';
import UserManagement from './pages/UserManagement';
import SystemSettings from './pages/SystemSettings';
import Profile from './pages/Profile';
import Login from './pages/Login';
import './App.css';

// Protected Route Component
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner-large"></div>
        <p>Loading...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Check if user has required role (if allowedRoles is specified)
  if (allowedRoles && !allowedRoles.includes(user.role_id)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

// Main App Layout (with sidebar and header)
const AppLayout = () => {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="app-container">
      <Sidebar />
      <div className="main-content">
        <Header />
        <div className="page-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/employees" element={
              <ProtectedRoute allowedRoles={[1, 2]}>
                <Employees />
              </ProtectedRoute>
            } />
            <Route path="/organization" element={<Organization />} />
            <Route path="/leave-management" element={<LeaveManagement />} />
            <Route path="/user-management" element={
              <ProtectedRoute allowedRoles={[1]}>
                <UserManagement />
              </ProtectedRoute>
            } />
            <Route path="/system-settings" element={
              <ProtectedRoute allowedRoles={[1]}>
                <SystemSettings />
              </ProtectedRoute>
            } />
            <Route path="/profile" element={<Profile />} />
          </Routes>
        </div>
      </div>
    </div>
  );
};

function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/*" element={<AppLayout />} />
        </Routes>
      </ThemeProvider>
    </AuthProvider>
  );
}

export default App;
