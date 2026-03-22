import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  LayoutDashboard, 
  Users, 
  Building2, 
  Calendar, 
  Clock, 
  DollarSign,
  Timer,
  Package,
  Receipt,
  FileText,
  BarChart3,
  UserPlus,
  Bell,
  UserCog,
  Settings,
  ChevronRight
} from 'lucide-react';
import './Sidebar.css';

const Sidebar = () => {
  const location = useLocation();
  const { user, isAdmin, isManager } = useAuth();

  // Get initials from name
  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  // Menu items visible to all users
  const commonMenuItems = [
    { path: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { path: '/leave-management', icon: Calendar, label: 'Leave Management' },
    { path: '/organization', icon: Building2, label: 'Organization' },
  ];

  // Menu items visible to Admin and Manager only
  const managerMenuItems = [
    { path: '/employees', icon: Users, label: 'Employees' },
    { path: '/attendance', icon: Clock, label: 'Attendance' },
    { path: '/timesheet', icon: Timer, label: 'Timesheet' },
    { path: '/reports', icon: BarChart3, label: 'Reports' },
    { path: '/onboarding', icon: UserPlus, label: 'Onboarding' },
  ];

  // Future menu items (can be added later)
  const futureMenuItems = [
    { path: '/payroll', icon: DollarSign, label: 'Payroll' },
    { path: '/assets', icon: Package, label: 'Assets' },
    { path: '/expenses', icon: Receipt, label: 'Expenses' },
    { path: '/documents', icon: FileText, label: 'Documents' },
    { path: '/notifications', icon: Bell, label: 'Notifications' },
  ];

  const adminMenuItems = [
    { path: '/user-management', icon: UserCog, label: 'User Management' },
    { path: '/system-settings', icon: Settings, label: 'System Settings' },
  ];

  // Build menu based on role
  let mainMenuItems = [...commonMenuItems];
  if (isAdmin() || isManager()) {
    mainMenuItems = [...commonMenuItems, ...managerMenuItems];
  }

  const isActive = (path) => {
    if (path === '/dashboard' && location.pathname === '/') return true;
    return location.pathname === path;
  };

  const roleLabels = { 1: 'ADMIN', 2: 'MANAGER', 3: 'EMPLOYEE' };

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="logo">
          <div className="logo-icon">
            <Building2 size={24} />
          </div>
          <div className="logo-text">
            <span className="logo-title">Dream Bot</span>
            <span className="logo-subtitle">HRMS</span>
          </div>
        </div>
      </div>

      <div className="user-profile">
        <div className="user-avatar" style={{ background: user?.avatar_color || '#3b82f6' }}>
          <span>{getInitials(user?.employee_name)}</span>
        </div>
        <div className="user-info">
          <span className="user-name">{user?.employee_name || 'User'}</span>
          <span className="user-role">{user?.position || 'Employee'}</span>
          <span className={`user-badge role-${user?.role_id || 3}`}>
            {roleLabels[user?.role_id] || 'EMPLOYEE'}
          </span>
        </div>
      </div>

      <nav className="sidebar-nav">
        <ul className="nav-list">
          {mainMenuItems.map((item) => (
            <li key={item.path}>
              <NavLink 
                to={item.path} 
                className={`nav-link ${isActive(item.path) ? 'active' : ''}`}
              >
                <item.icon size={20} className="nav-icon" />
                <span className="nav-label">{item.label}</span>
                <ChevronRight size={16} className="nav-arrow" />
              </NavLink>
            </li>
          ))}
        </ul>

        {isAdmin() && (
          <div className="nav-section">
            <span className="nav-section-title">ADMIN</span>
            <ul className="nav-list">
              {adminMenuItems.map((item) => (
                <li key={item.path}>
                  <NavLink 
                    to={item.path} 
                    className={`nav-link ${isActive(item.path) ? 'active' : ''}`}
                  >
                    <item.icon size={20} className="nav-icon" />
                    <span className="nav-label">{item.label}</span>
                    <ChevronRight size={16} className="nav-arrow" />
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        )}
      </nav>
    </aside>
  );
};

export default Sidebar;
