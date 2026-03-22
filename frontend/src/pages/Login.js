import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { User, Lock, Eye, EyeOff, Shield, Users, Briefcase, LogIn, Building2 } from 'lucide-react';
import './Login.css';

const Login = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  
  const [selectedRole, setSelectedRole] = useState(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const roles = [
    { 
      id: 1, 
      name: 'Admin', 
      icon: Shield, 
      description: 'Full system access',
      color: '#ef4444',
      hint: 'e.g., rajesh.kumar'
    },
    { 
      id: 2, 
      name: 'Manager', 
      icon: Users, 
      description: 'Team management',
      color: '#f59e0b',
      hint: 'e.g., priya.sharma'
    },
    { 
      id: 3, 
      name: 'Employee', 
      icon: Briefcase, 
      description: 'Personal access',
      color: '#3b82f6',
      hint: 'e.g., vikram.singh'
    }
  ];

  const handleRoleSelect = (roleId) => {
    setSelectedRole(roleId);
    setError('');
    setUsername('');
    setPassword('');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');

    if (!username.trim()) {
      setError('Please enter your username');
      return;
    }

    if (!password.trim()) {
      setError('Please enter your password');
      return;
    }

    setLoading(true);

    const result = await login(username.trim(), password);

    if (result.success) {
      // Verify role matches selection
      if (result.user.role_id !== selectedRole) {
        const roleNames = { 1: 'Admin', 2: 'Manager', 3: 'Employee' };
        setError(`This account is registered as ${roleNames[result.user.role_id]}, not ${roleNames[selectedRole]}`);
        setLoading(false);
        return;
      }
      navigate('/dashboard');
    } else {
      setError(result.error);
    }

    setLoading(false);
  };

  const handleBackToRoles = () => {
    setSelectedRole(null);
    setUsername('');
    setPassword('');
    setError('');
  };

  const selectedRoleInfo = roles.find(r => r.id === selectedRole);

  return (
    <div className="login-page">
      <div className="login-background">
        <div className="bg-shape shape-1"></div>
        <div className="bg-shape shape-2"></div>
        <div className="bg-shape shape-3"></div>
      </div>

      <div className="login-container">
        {/* Logo and Title */}
        <div className="login-header">
          <div className="login-logo">
            <Building2 size={40} />
          </div>
          <h1>Dream Bot</h1>
          <p className="login-subtitle">Human Resource Management System</p>
        </div>

        {!selectedRole ? (
          /* Role Selection */
          <div className="role-selection">
            <h2>Select Your Role</h2>
            <p className="role-instruction">Choose how you want to sign in</p>

            <div className="role-cards">
              {roles.map((role) => {
                const IconComponent = role.icon;
                return (
                  <button
                    key={role.id}
                    className="role-card"
                    onClick={() => handleRoleSelect(role.id)}
                    style={{ '--role-color': role.color }}
                  >
                    <div className="role-icon">
                      <IconComponent size={28} />
                    </div>
                    <div className="role-info">
                      <span className="role-name">{role.name}</span>
                      <span className="role-desc">{role.description}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          /* Login Form */
          <div className="login-form-container">
            <button className="back-button" onClick={handleBackToRoles}>
              ← Back to roles
            </button>

            <div className="selected-role-badge" style={{ '--role-color': selectedRoleInfo?.color }}>
              {selectedRoleInfo && <selectedRoleInfo.icon size={20} />}
              <span>Login as {selectedRoleInfo?.name}</span>
            </div>

            <form className="login-form" onSubmit={handleLogin}>
              {error && (
                <div className="login-error">
                  <span>{error}</span>
                </div>
              )}

              <div className="form-group">
                <label>Username</label>
                <div className="input-wrapper">
                  <User size={18} className="input-icon" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={selectedRoleInfo?.hint || 'Enter username'}
                    autoFocus
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Password</label>
                <div className="input-wrapper">
                  <Lock size={18} className="input-icon" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button type="submit" className="login-button" disabled={loading}>
                {loading ? (
                  <span className="loading-spinner"></span>
                ) : (
                  <>
                    <LogIn size={18} />
                    <span>Sign In</span>
                  </>
                )}
              </button>
            </form>

            <div className="login-help">
              <p>Forgot your password? Contact your administrator.</p>
            </div>
          </div>
        )}

        <div className="login-footer">
          <p>© 2026 Dream Bot. All rights reserved.</p>
        </div>
      </div>
    </div>
  );
};

export default Login;
