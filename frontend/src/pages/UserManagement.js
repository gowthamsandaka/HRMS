import React, { useState, useEffect } from 'react';
import { 
  Users, 
  UserCheck, 
  UserX, 
  Shield,
  Circle,
  Search,
  Plus,
  Edit2,
  Trash2,
  X,
  Check,
  Eye,
  EyeOff,
  Key,
  RefreshCw,
  Copy,
  CheckCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import './UserManagement.css';

const UserManagement = () => {
  const { user: currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState('users');
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('All Roles');
  const [statusFilter, setStatusFilter] = useState('All Status');
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [showEditUserModal, setShowEditUserModal] = useState(false);
  const [showAddRoleModal, setShowAddRoleModal] = useState(false);
  const [showEditRoleModal, setShowEditRoleModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedRole, setSelectedRole] = useState(null);
  
  // Password management states
  const [showPasswords, setShowPasswords] = useState({});
  const [showResetPasswordModal, setShowResetPasswordModal] = useState(false);
  const [resetPasswordUser, setResetPasswordUser] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState('');
  
  const [newUser, setNewUser] = useState({
    employee_id: '',
    username: '',
    email: '',
    role_id: '',
    status: 'active',
    password: ''
  });
  const [newRole, setNewRole] = useState({
    name: '',
    description: '',
    permissions: []
  });

  const allPermissions = [
    'view_employees', 'edit_employees', 'delete_employees',
    'view_attendance', 'manage_attendance',
    'view_leave', 'approve_leave', 'manage_leave',
    'view_payroll', 'manage_payroll',
    'view_reports', 'generate_reports',
    'manage_users', 'manage_roles', 'manage_settings'
  ];

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [usersData, rolesData, statsData, employeesData] = await Promise.all([
        api.getUsers(),
        api.getRoles(),
        api.getUserStats(),
        api.getEmployees()
      ]);
      setUsers(usersData);
      setRoles(rolesData);
      setStats(statsData);
      setEmployees(employeesData);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    try {
      await api.createUser(newUser);
      await fetchData();
      setShowAddUserModal(false);
      setNewUser({ employee_id: '', username: '', email: '', role_id: '', status: 'active' });
    } catch (error) {
      console.error('Error adding user:', error);
      alert(error.message || 'Error adding user');
    }
  };

  const handleEditUser = async (e) => {
    e.preventDefault();
    try {
      await api.updateUser(selectedUser.id, selectedUser);
      await fetchData();
      setShowEditUserModal(false);
      setSelectedUser(null);
    } catch (error) {
      console.error('Error updating user:', error);
    }
  };

  const handleDeleteUser = async (id) => {
    if (window.confirm('Are you sure you want to delete this user?')) {
      try {
        await api.deleteUser(id);
        await fetchData();
      } catch (error) {
        console.error('Error deleting user:', error);
      }
    }
  };

  // Toggle password visibility for a specific user
  const togglePasswordVisibility = (userId) => {
    setShowPasswords(prev => ({
      ...prev,
      [userId]: !prev[userId]
    }));
  };

  // Generate random password
  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let password = '';
    for (let i = 0; i < 10; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setNewPassword(password);
  };

  // Reset password for a user
  const handleResetPassword = async () => {
    if (!newPassword || newPassword.length < 6) {
      setResetError('Password must be at least 6 characters');
      return;
    }

    setResetLoading(true);
    setResetError('');

    try {
      const response = await fetch('http://localhost:5000/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: resetPasswordUser.id,
          new_password: newPassword,
          admin_id: currentUser.id
        })
      });

      const data = await response.json();

      if (!response.ok) {
        setResetError(data.error || 'Failed to reset password');
        setResetLoading(false);
        return;
      }

      // Refresh user list
      await fetchData();
      setShowResetPasswordModal(false);
      setResetPasswordUser(null);
      setNewPassword('');
      alert('Password reset successfully!');
    } catch (error) {
      setResetError('Network error. Please try again.');
    }
    setResetLoading(false);
  };

  const handleAddRole = async (e) => {
    e.preventDefault();
    try {
      await api.createRole(newRole);
      await fetchData();
      setShowAddRoleModal(false);
      setNewRole({ name: '', description: '', permissions: [] });
    } catch (error) {
      console.error('Error adding role:', error);
    }
  };

  const handleEditRole = async (e) => {
    e.preventDefault();
    try {
      await api.updateRole(selectedRole.id, selectedRole);
      await fetchData();
      setShowEditRoleModal(false);
      setSelectedRole(null);
    } catch (error) {
      console.error('Error updating role:', error);
    }
  };

  const handleDeleteRole = async (id) => {
    if (window.confirm('Are you sure you want to delete this role?')) {
      try {
        await api.deleteRole(id);
        await fetchData();
      } catch (error) {
        console.error('Error deleting role:', error);
        alert('Cannot delete role that is assigned to users');
      }
    }
  };

  const togglePermission = (permission, isEdit = false) => {
    if (isEdit && selectedRole) {
      const perms = selectedRole.permissions || [];
      setSelectedRole({
        ...selectedRole,
        permissions: perms.includes(permission)
          ? perms.filter(p => p !== permission)
          : [...perms, permission]
      });
    } else {
      const perms = newRole.permissions || [];
      setNewRole({
        ...newRole,
        permissions: perms.includes(permission)
          ? perms.filter(p => p !== permission)
          : [...perms, permission]
      });
    }
  };

  const filteredUsers = users.filter(user => {
    const matchesSearch = user.employee_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          user.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          user.email?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === 'All Roles' || user.role_name === roleFilter;
    const matchesStatus = statusFilter === 'All Status' || user.status === statusFilter.toLowerCase();
    return matchesSearch && matchesRole && matchesStatus;
  });

  const formatDate = (dateStr) => {
    if (!dateStr) return 'Never';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const statsData = [
    { title: 'Total Users', value: stats?.total || 0, icon: Users, iconColor: 'blue' },
    { title: 'Active', value: stats?.active || 0, icon: UserCheck, iconColor: 'green' },
    { title: 'Inactive', value: stats?.inactive || 0, icon: UserX, iconColor: 'red' },
    { title: 'Admins', value: stats?.admins || 0, icon: Shield, iconColor: 'yellow' },
    { title: 'Roles', value: stats?.totalRoles || 0, icon: Circle, iconColor: 'gray' }
  ];

  if (loading) {
    return <div className="user-management-page loading">Loading...</div>;
  }

  return (
    <div className="user-management-page">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1>User Management</h1>
          <p>Manage users, roles, and permissions for Dream Bot</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-primary" onClick={() => setShowAddUserModal(true)}>
            <Plus size={18} />
            Add User
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="stats-grid">
        {statsData.map((stat, index) => (
          <div className="stat-card" key={index}>
            <div className="stat-info">
              <h3>{stat.title}</h3>
              <div className="stat-value">{stat.value}</div>
            </div>
            <div className={`stat-icon ${stat.iconColor}`}>
              <stat.icon size={20} />
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="card users-card">
        <div className="tabs">
          <button 
            className={`tab ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            Users
          </button>
          <button 
            className={`tab ${activeTab === 'roles' ? 'active' : ''}`}
            onClick={() => setActiveTab('roles')}
          >
            Roles & Permissions
          </button>
        </div>

        {activeTab === 'users' && (
          <div className="users-content">
            <div className="section-header">
              <div>
                <h2>System Users</h2>
                <p>Manage user accounts and access</p>
              </div>
            </div>

            {/* Filters */}
            <div className="filters-row">
              <div className="search-input-wrapper">
                <Search size={18} className="search-icon" />
                <input
                  type="text"
                  placeholder="Search users..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <select 
                value={roleFilter} 
                onChange={(e) => setRoleFilter(e.target.value)}
                className="filter-select"
              >
                <option>All Roles</option>
                {roles.map(role => (
                  <option key={role.id}>{role.name}</option>
                ))}
              </select>
              <select 
                value={statusFilter} 
                onChange={(e) => setStatusFilter(e.target.value)}
                className="filter-select"
              >
                <option>All Status</option>
                <option>Active</option>
                <option>Inactive</option>
              </select>
            </div>

            {/* Users Table */}
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Username</th>
                    <th>Password</th>
                    <th>Role</th>
                    <th>Last Login</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="empty-state">
                        No users found. Add your first user to get started.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map(user => (
                      <tr key={user.id}>
                        <td>
                          <div className="user-cell">
                            <div className={`avatar ${user.avatar_color || 'blue'}`}>
                              {user.employee_name?.split(' ').map(n => n[0]).join('') || 'U'}
                            </div>
                            <div className="user-info">
                              <span className="user-name">{user.employee_name}</span>
                              <span className="user-email">{user.email}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <code className="username-code">{user.username}</code>
                        </td>
                        <td>
                          <div className="password-cell">
                            <code className="password-code">
                              {showPasswords[user.id] ? user.password : '••••••••'}
                            </code>
                            <button 
                              className="btn-icon-small"
                              onClick={() => togglePasswordVisibility(user.id)}
                              title={showPasswords[user.id] ? 'Hide password' : 'Show password'}
                            >
                              {showPasswords[user.id] ? <EyeOff size={14} /> : <Eye size={14} />}
                            </button>
                          </div>
                        </td>
                        <td>
                          <span className={`role-badge ${user.role_name?.toLowerCase()}`}>
                            {user.role_name}
                          </span>
                        </td>
                        <td>{formatDate(user.last_login)}</td>
                        <td>
                          <span className={`status-badge ${user.status}`}>
                            {user.status}
                          </span>
                        </td>
                        <td>
                          <div className="action-buttons">
                            <button 
                              className="btn-icon"
                              onClick={() => { 
                                setResetPasswordUser(user); 
                                setNewPassword(''); 
                                setResetError('');
                                setShowResetPasswordModal(true); 
                              }}
                              title="Reset Password"
                            >
                              <Key size={16} />
                            </button>
                            <button 
                              className="btn-icon"
                              onClick={() => { setSelectedUser(user); setShowEditUserModal(true); }}
                              title="Edit User"
                            >
                              <Edit2 size={16} />
                            </button>
                            <button 
                              className="btn-icon delete"
                              onClick={() => handleDeleteUser(user.id)}
                              title="Delete User"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'roles' && (
          <div className="roles-content">
            <div className="section-header">
              <div>
                <h2>Roles & Permissions</h2>
                <p>Define roles and their access levels</p>
              </div>
            </div>

            <div className="roles-grid">
              {roles.map(role => (
                <div key={role.id} className="role-card">
                  <div className="role-header">
                    <div>
                      <h3>{role.name}</h3>
                      <p>{role.description}</p>
                    </div>
                    <div className="role-actions">
                      <button 
                        className="btn-icon"
                        onClick={() => { setSelectedRole(role); setShowEditRoleModal(true); }}
                        title="View/Edit Permissions"
                      >
                        <Edit2 size={16} />
                      </button>
                    </div>
                  </div>
                  <div className="role-stats">
                    <span className="user-count">{role.user_count} users</span>
                  </div>
                  <div className="permissions-list">
                    {role.permissions?.includes('all') ? (
                      <span className="permission-tag all">All Permissions</span>
                    ) : (
                      role.permissions?.slice(0, 4).map((perm, idx) => (
                        <span key={idx} className="permission-tag">{perm.replace(/_/g, ' ')}</span>
                      ))
                    )}
                    {role.permissions?.length > 4 && !role.permissions?.includes('all') && (
                      <span className="permission-tag more">+{role.permissions.length - 4} more</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Add User Modal */}
      {showAddUserModal && (
        <div className="modal-overlay" onClick={() => setShowAddUserModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Add New User</h2>
              <button className="close-btn" onClick={() => setShowAddUserModal(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleAddUser} className="modal-body">
              <div className="form-group">
                <label>Employee</label>
                <select
                  value={newUser.employee_id}
                  onChange={e => {
                    const emp = employees.find(em => em.id === parseInt(e.target.value));
                    setNewUser({ 
                      ...newUser, 
                      employee_id: parseInt(e.target.value),
                      username: emp ? `${emp.first_name.toLowerCase()}.${emp.last_name.toLowerCase()}` : '',
                      email: emp ? emp.email : ''
                    });
                  }}
                  required
                >
                  <option value="">Select Employee</option>
                  {employees
                    .filter(emp => !users.find(u => u.employee_id === emp.id))
                    .map(emp => (
                      <option key={emp.id} value={emp.id}>
                        {emp.first_name} {emp.last_name} - {emp.role}
                      </option>
                    ))}
                </select>
              </div>
              <div className="form-group">
                <label>Username</label>
                <input
                  type="text"
                  value={newUser.username}
                  onChange={e => setNewUser({ ...newUser, username: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Email</label>
                <input
                  type="email"
                  value={newUser.email}
                  onChange={e => setNewUser({ ...newUser, email: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Role</label>
                <select
                  value={newUser.role_id}
                  onChange={e => setNewUser({ ...newUser, role_id: parseInt(e.target.value) })}
                  required
                >
                  <option value="">Select Role</option>
                  {roles.map(role => (
                    <option key={role.id} value={role.id}>{role.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Status</label>
                <select
                  value={newUser.status}
                  onChange={e => setNewUser({ ...newUser, status: e.target.value })}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowAddUserModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Add User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {showEditUserModal && selectedUser && (
        <div className="modal-overlay" onClick={() => setShowEditUserModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Edit User</h2>
              <button className="close-btn" onClick={() => setShowEditUserModal(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleEditUser} className="modal-body">
              <div className="form-group">
                <label>Username</label>
                <input
                  type="text"
                  value={selectedUser.username}
                  onChange={e => setSelectedUser({ ...selectedUser, username: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Email</label>
                <input
                  type="email"
                  value={selectedUser.email}
                  onChange={e => setSelectedUser({ ...selectedUser, email: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Role</label>
                <select
                  value={selectedUser.role_id}
                  onChange={e => setSelectedUser({ ...selectedUser, role_id: parseInt(e.target.value) })}
                  required
                >
                  {roles.map(role => (
                    <option key={role.id} value={role.id}>{role.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Status</label>
                <select
                  value={selectedUser.status}
                  onChange={e => setSelectedUser({ ...selectedUser, status: e.target.value })}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowEditUserModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Role Modal */}
      {showAddRoleModal && (
        <div className="modal-overlay" onClick={() => setShowAddRoleModal(false)}>
          <div className="modal modal-large" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Add New Role</h2>
              <button className="close-btn" onClick={() => setShowAddRoleModal(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleAddRole} className="modal-body">
              <div className="form-group">
                <label>Role Name</label>
                <input
                  type="text"
                  value={newRole.name}
                  onChange={e => setNewRole({ ...newRole, name: e.target.value })}
                  placeholder="e.g., Team Lead"
                  required
                />
              </div>
              <div className="form-group">
                <label>Description</label>
                <input
                  type="text"
                  value={newRole.description}
                  onChange={e => setNewRole({ ...newRole, description: e.target.value })}
                  placeholder="Brief description of this role"
                />
              </div>
              <div className="form-group">
                <label>Permissions</label>
                <div className="permissions-grid">
                  {allPermissions.map(perm => (
                    <label key={perm} className="permission-checkbox">
                      <input
                        type="checkbox"
                        checked={newRole.permissions?.includes(perm)}
                        onChange={() => togglePermission(perm)}
                      />
                      <span>{perm.replace(/_/g, ' ')}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowAddRoleModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Create Role
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Role Modal */}
      {showEditRoleModal && selectedRole && (
        <div className="modal-overlay" onClick={() => setShowEditRoleModal(false)}>
          <div className="modal modal-large" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Edit Role: {selectedRole.name}</h2>
              <button className="close-btn" onClick={() => setShowEditRoleModal(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleEditRole} className="modal-body">
              <div className="form-group">
                <label>Role Name</label>
                <input
                  type="text"
                  value={selectedRole.name}
                  onChange={e => setSelectedRole({ ...selectedRole, name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Description</label>
                <input
                  type="text"
                  value={selectedRole.description || ''}
                  onChange={e => setSelectedRole({ ...selectedRole, description: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Permissions</label>
                <div className="permissions-grid">
                  {allPermissions.map(perm => (
                    <label key={perm} className="permission-checkbox">
                      <input
                        type="checkbox"
                        checked={selectedRole.permissions?.includes(perm) || selectedRole.permissions?.includes('all')}
                        onChange={() => togglePermission(perm, true)}
                        disabled={selectedRole.permissions?.includes('all')}
                      />
                      <span>{perm.replace(/_/g, ' ')}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowEditRoleModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {showResetPasswordModal && resetPasswordUser && (
        <div className="modal-overlay">
          <div className="modal reset-password-modal">
            <div className="modal-header">
              <h2>
                <Key size={20} />
                Reset Password
              </h2>
              <button className="modal-close" onClick={() => setShowResetPasswordModal(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <div className="reset-user-info">
                <div className={`avatar ${resetPasswordUser.avatar_color || 'blue'}`}>
                  {resetPasswordUser.employee_name?.split(' ').map(n => n[0]).join('') || 'U'}
                </div>
                <div>
                  <strong>{resetPasswordUser.employee_name}</strong>
                  <span>@{resetPasswordUser.username}</span>
                </div>
              </div>

              {resetError && (
                <div className="error-message">
                  {resetError}
                </div>
              )}

              <div className="form-group">
                <label>New Password</label>
                <div className="password-input-row">
                  <input
                    type="text"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="password-input"
                  />
                  <button 
                    type="button" 
                    className="btn-secondary generate-btn"
                    onClick={generatePassword}
                  >
                    <RefreshCw size={14} />
                    Generate
                  </button>
                  <button 
                    type="button" 
                    className="btn-secondary copy-btn"
                    onClick={() => {
                      navigator.clipboard.writeText(newPassword);
                      alert('Password copied to clipboard!');
                    }}
                    disabled={!newPassword}
                    title="Copy password"
                  >
                    <Copy size={14} />
                  </button>
                </div>
                <small>Password must be at least 6 characters. Click "Copy" to save the password before resetting.</small>
              </div>

              <div className="form-actions">
                <button 
                  type="button" 
                  className="btn-secondary" 
                  onClick={() => setShowResetPasswordModal(false)}
                >
                  Cancel
                </button>
                <button 
                  type="button" 
                  className="btn-primary"
                  onClick={handleResetPassword}
                  disabled={resetLoading || !newPassword || newPassword.length < 6}
                >
                  {resetLoading ? 'Resetting...' : 'Reset Password'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserManagement;
