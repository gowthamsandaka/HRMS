import React, { useState, useEffect } from 'react';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Building2,
  Briefcase,
  Calendar,
  Shield,
  Edit3,
  Save,
  X,
  Heart,
  AlertCircle,
  Check,
  Clock,
  DollarSign,
  Users,
  Award,
  Key,
  Eye,
  EyeOff,
  Lock
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './Profile.css';

const Profile = () => {
  const { user: authUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  
  // Password change states
  const [showPasswordSection, setShowPasswordSection] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: ''
  });
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  // Current logged-in user ID from auth
  const currentUserId = authUser?.employee_id || 1;

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const res = await fetch(`http://localhost:5000/api/profile/${currentUserId}`);
      const data = await res.json();
      setProfile(data);
      setEditForm({
        phone: data.phone || '',
        personal_email: data.personal_email || '',
        date_of_birth: data.date_of_birth || '',
        gender: data.gender || '',
        address: data.address || '',
        city: data.city || '',
        state: data.state || '',
        zip_code: data.zip_code || '',
        country: data.country || 'India',
        emergency_contact_name: data.emergency_contact_name || '',
        emergency_contact_phone: data.emergency_contact_phone || '',
        emergency_contact_relationship: data.emergency_contact_relationship || '',
        blood_group: data.blood_group || '',
        marital_status: data.marital_status || ''
      });
      setLoading(false);
    } catch (error) {
      console.error('Error fetching profile:', error);
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch(`http://localhost:5000/api/profile/${currentUserId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm)
      });

      if (res.ok) {
        await fetchProfile();
        setEditing(false);
        setMessage({ type: 'success', text: 'Profile updated successfully!' });
      } else {
        setMessage({ type: 'error', text: 'Failed to update profile' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Network error. Please try again.' });
    }
    setSaving(false);
  };

  const handleChangePassword = async () => {
    setPasswordError('');

    // Validate
    if (!passwordForm.current_password) {
      setPasswordError('Please enter your current password');
      return;
    }
    if (!passwordForm.new_password) {
      setPasswordError('Please enter a new password');
      return;
    }
    if (passwordForm.new_password.length < 6) {
      setPasswordError('New password must be at least 6 characters');
      return;
    }
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      setPasswordError('New passwords do not match');
      return;
    }

    setChangingPassword(true);

    try {
      const res = await fetch('http://localhost:5000/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: authUser?.id,
          current_password: passwordForm.current_password,
          new_password: passwordForm.new_password
        })
      });

      const data = await res.json();

      if (!res.ok) {
        setPasswordError(data.error || 'Failed to change password');
        setChangingPassword(false);
        return;
      }

      setMessage({ type: 'success', text: 'Password changed successfully!' });
      setShowPasswordSection(false);
      setPasswordForm({ current_password: '', new_password: '', confirm_password: '' });
    } catch (error) {
      setPasswordError('Network error. Please try again.');
    }
    setChangingPassword(false);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    });
  };

  const getInitials = (firstName, lastName) => {
    return `${firstName?.charAt(0) || ''}${lastName?.charAt(0) || ''}`.toUpperCase();
  };

  if (loading) {
    return <div className="profile-page loading">Loading profile...</div>;
  }

  if (!profile) {
    return <div className="profile-page error">Profile not found</div>;
  }

  return (
    <div className="profile-page">
      {/* Profile Header */}
      <div className="profile-header-card">
        <div className="profile-cover" />
        <div className="profile-header-content">
          <div className={`profile-avatar-large ${profile.avatar_color || 'blue'}`}>
            {getInitials(profile.first_name, profile.last_name)}
          </div>
          <div className="profile-header-info">
            <h1>{profile.first_name} {profile.last_name}</h1>
            <p className="profile-role">{profile.role}</p>
            <div className="profile-badges">
              <span className="badge department">
                <Building2 size={14} />
                {profile.department_name || 'No Department'}
              </span>
              <span className="badge employee-id">
                <Briefcase size={14} />
                {profile.employee_id || `EMP-${String(profile.id).padStart(4, '0')}`}
              </span>
              <span className={`badge status ${profile.status}`}>
                {profile.status === 'active' ? <Check size={14} /> : profile.status === 'onleave' ? <Calendar size={14} /> : <Clock size={14} />}
                {profile.status === 'active' ? 'Active' : profile.status === 'onleave' ? 'On Leave' : 'Inactive'}
              </span>
            </div>
          </div>
          <div className="profile-actions">
            {!editing ? (
              <button className="btn btn-primary" onClick={() => setEditing(true)}>
                <Edit3 size={16} />
                Edit Profile
              </button>
            ) : (
              <>
                <button className="btn btn-secondary" onClick={() => setEditing(false)}>
                  <X size={16} />
                  Cancel
                </button>
                <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
                  <Save size={16} />
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {message && (
        <div className={`message-toast ${message.type}`}>
          {message.type === 'success' ? <Check size={18} /> : <AlertCircle size={18} />}
          {message.text}
        </div>
      )}

      <div className="profile-content">
        {/* Left Column */}
        <div className="profile-left">
          {/* Personal Information */}
          <div className="profile-card">
            <div className="card-header">
              <h2>
                <User size={20} />
                Personal Information
              </h2>
            </div>
            <div className="card-body">
              <div className="info-grid">
                <div className="info-item">
                  <label>Full Name</label>
                  <span>{profile.first_name} {profile.last_name}</span>
                </div>
                <div className="info-item">
                  <label>Email</label>
                  <span>{profile.email}</span>
                </div>
                <div className="info-item">
                  <label>Phone</label>
                  {editing ? (
                    <input
                      type="tel"
                      value={editForm.phone}
                      onChange={(e) => setEditForm({...editForm, phone: e.target.value})}
                      placeholder="Enter phone number"
                    />
                  ) : (
                    <span>{profile.phone || 'Not provided'}</span>
                  )}
                </div>
                <div className="info-item">
                  <label>Personal Email</label>
                  {editing ? (
                    <input
                      type="email"
                      value={editForm.personal_email}
                      onChange={(e) => setEditForm({...editForm, personal_email: e.target.value})}
                      placeholder="Enter personal email"
                    />
                  ) : (
                    <span>{profile.personal_email || 'Not provided'}</span>
                  )}
                </div>
                <div className="info-item">
                  <label>Date of Birth</label>
                  {editing ? (
                    <input
                      type="date"
                      value={editForm.date_of_birth}
                      onChange={(e) => setEditForm({...editForm, date_of_birth: e.target.value})}
                    />
                  ) : (
                    <span>{formatDate(profile.date_of_birth)}</span>
                  )}
                </div>
                <div className="info-item">
                  <label>Gender</label>
                  {editing ? (
                    <select
                      value={editForm.gender}
                      onChange={(e) => setEditForm({...editForm, gender: e.target.value})}
                    >
                      <option value="">Select</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  ) : (
                    <span>{profile.gender || 'Not specified'}</span>
                  )}
                </div>
                <div className="info-item">
                  <label>Blood Group</label>
                  {editing ? (
                    <select
                      value={editForm.blood_group}
                      onChange={(e) => setEditForm({...editForm, blood_group: e.target.value})}
                    >
                      <option value="">Select</option>
                      <option value="A+">A+</option>
                      <option value="A-">A-</option>
                      <option value="B+">B+</option>
                      <option value="B-">B-</option>
                      <option value="O+">O+</option>
                      <option value="O-">O-</option>
                      <option value="AB+">AB+</option>
                      <option value="AB-">AB-</option>
                    </select>
                  ) : (
                    <span>{profile.blood_group || 'Not provided'}</span>
                  )}
                </div>
                <div className="info-item">
                  <label>Marital Status</label>
                  {editing ? (
                    <select
                      value={editForm.marital_status}
                      onChange={(e) => setEditForm({...editForm, marital_status: e.target.value})}
                    >
                      <option value="">Select</option>
                      <option value="Single">Single</option>
                      <option value="Married">Married</option>
                      <option value="Divorced">Divorced</option>
                      <option value="Widowed">Widowed</option>
                    </select>
                  ) : (
                    <span>{profile.marital_status || 'Not provided'}</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Address */}
          <div className="profile-card">
            <div className="card-header">
              <h2>
                <MapPin size={20} />
                Address
              </h2>
            </div>
            <div className="card-body">
              {editing ? (
                <div className="info-grid">
                  <div className="info-item full-width">
                    <label>Street Address</label>
                    <input
                      type="text"
                      value={editForm.address}
                      onChange={(e) => setEditForm({...editForm, address: e.target.value})}
                      placeholder="Enter street address"
                    />
                  </div>
                  <div className="info-item">
                    <label>City</label>
                    <input
                      type="text"
                      value={editForm.city}
                      onChange={(e) => setEditForm({...editForm, city: e.target.value})}
                      placeholder="Enter city"
                    />
                  </div>
                  <div className="info-item">
                    <label>State</label>
                    <input
                      type="text"
                      value={editForm.state}
                      onChange={(e) => setEditForm({...editForm, state: e.target.value})}
                      placeholder="Enter state"
                    />
                  </div>
                  <div className="info-item">
                    <label>ZIP Code</label>
                    <input
                      type="text"
                      value={editForm.zip_code}
                      onChange={(e) => setEditForm({...editForm, zip_code: e.target.value})}
                      placeholder="Enter ZIP code"
                    />
                  </div>
                  <div className="info-item">
                    <label>Country</label>
                    <input
                      type="text"
                      value={editForm.country}
                      onChange={(e) => setEditForm({...editForm, country: e.target.value})}
                      placeholder="Enter country"
                    />
                  </div>
                </div>
              ) : (
                <div className="address-display">
                  {profile.address || profile.city || profile.state ? (
                    <>
                      {profile.address && <p>{profile.address}</p>}
                      <p>
                        {[profile.city, profile.state, profile.zip_code].filter(Boolean).join(', ')}
                      </p>
                      {profile.country && <p>{profile.country}</p>}
                    </>
                  ) : (
                    <p className="not-provided">Address not provided</p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Emergency Contact */}
          <div className="profile-card">
            <div className="card-header">
              <h2>
                <Heart size={20} />
                Emergency Contact
              </h2>
            </div>
            <div className="card-body">
              <div className="info-grid">
                <div className="info-item">
                  <label>Contact Name</label>
                  {editing ? (
                    <input
                      type="text"
                      value={editForm.emergency_contact_name}
                      onChange={(e) => setEditForm({...editForm, emergency_contact_name: e.target.value})}
                      placeholder="Contact person name"
                    />
                  ) : (
                    <span>{profile.emergency_contact_name || 'Not provided'}</span>
                  )}
                </div>
                <div className="info-item">
                  <label>Phone</label>
                  {editing ? (
                    <input
                      type="tel"
                      value={editForm.emergency_contact_phone}
                      onChange={(e) => setEditForm({...editForm, emergency_contact_phone: e.target.value})}
                      placeholder="Contact phone number"
                    />
                  ) : (
                    <span>{profile.emergency_contact_phone || 'Not provided'}</span>
                  )}
                </div>
                <div className="info-item">
                  <label>Relationship</label>
                  {editing ? (
                    <select
                      value={editForm.emergency_contact_relationship}
                      onChange={(e) => setEditForm({...editForm, emergency_contact_relationship: e.target.value})}
                    >
                      <option value="">Select</option>
                      <option value="Spouse">Spouse</option>
                      <option value="Parent">Parent</option>
                      <option value="Sibling">Sibling</option>
                      <option value="Child">Child</option>
                      <option value="Friend">Friend</option>
                      <option value="Other">Other</option>
                    </select>
                  ) : (
                    <span>{profile.emergency_contact_relationship || 'Not provided'}</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="profile-right">
          {/* Employment Details */}
          <div className="profile-card">
            <div className="card-header">
              <h2>
                <Briefcase size={20} />
                Employment Details
              </h2>
            </div>
            <div className="card-body">
              <div className="info-grid">
                <div className="info-item">
                  <label>Employee ID</label>
                  <span>{profile.employee_id || `EMP-${String(profile.id).padStart(4, '0')}`}</span>
                </div>
                <div className="info-item">
                  <label>Department</label>
                  <span>{profile.reports_to ? (profile.department_name || 'N/A') : 'Top Level (Organization)'}</span>
                </div>
                <div className="info-item">
                  <label>Position</label>
                  <span>{profile.role}</span>
                </div>
                <div className="info-item">
                  <label>Reports To</label>
                  <span>
                    {profile.manager_name ? (
                      <>
                        {profile.manager_name}
                        <small className="manager-role">{profile.manager_role}</small>
                      </>
                    ) : (
                      'None (Top Level)'
                    )}
                  </span>
                </div>
                <div className="info-item">
                  <label>Join Date</label>
                  <span>{formatDate(profile.joining_date)}</span>
                </div>
                <div className="info-item">
                  <label>Employment Type</label>
                  <span>{profile.employment_type || 'Full-time'}</span>
                </div>
                <div className="info-item">
                  <label>Work Location</label>
                  <span>{profile.work_location || 'Office'}</span>
                </div>
                <div className="info-item">
                  <label>Status</label>
                  <span className={`status-text ${profile.status}`}>
                    {profile.status === 'active' ? 'Active' : profile.status === 'onleave' ? 'On Leave' : 'Inactive'}
                  </span>
                  {profile.leave_info && (
                    <span className="leave-detail">
                      {profile.leave_info.leave_type}: {new Date(profile.leave_info.start_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} - {new Date(profile.leave_info.end_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Leave Balance Summary */}
          <div className="profile-card">
            <div className="card-header">
              <h2>
                <Calendar size={20} />
                Leave Balance
              </h2>
            </div>
            <div className="card-body">
              {profile.leave_balances && profile.leave_balances.length > 0 ? (
                <div className="leave-summary-grid">
                  {profile.leave_balances.slice(0, 6).map((bal, idx) => (
                    <div key={idx} className={`leave-summary-item ${bal.color || 'blue'}`}>
                      <span className="leave-type-name">{bal.leave_type_name}</span>
                      <span className="leave-balance">{bal.balance} days</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="not-provided">No leave balance data available</p>
              )}
            </div>
          </div>

          {/* Account Information */}
          <div className="profile-card">
            <div className="card-header">
              <h2>
                <Shield size={20} />
                Account Information
              </h2>
            </div>
            <div className="card-body">
              <div className="info-grid">
                <div className="info-item">
                  <label>Username</label>
                  <span>{profile.username || 'N/A'}</span>
                </div>
                <div className="info-item">
                  <label>Last Login</label>
                  <span>{profile.last_login ? formatDate(profile.last_login) : 'N/A'}</span>
                </div>
              </div>
              
              {/* Password Change Section */}
              <div className="password-section">
                {!showPasswordSection ? (
                  <button 
                    className="btn btn-outline change-password-btn"
                    onClick={() => setShowPasswordSection(true)}
                  >
                    <Key size={16} />
                    Change Password
                  </button>
                ) : (
                  <div className="password-change-form">
                    <h4>
                      <Lock size={16} />
                      Change Your Password
                    </h4>
                    
                    {passwordError && (
                      <div className="password-error">
                        <AlertCircle size={14} />
                        {passwordError}
                      </div>
                    )}
                    
                    <div className="password-field">
                      <label>Current Password</label>
                      <div className="password-input-wrapper">
                        <input
                          type={showCurrentPassword ? 'text' : 'password'}
                          value={passwordForm.current_password}
                          onChange={(e) => setPasswordForm({...passwordForm, current_password: e.target.value})}
                          placeholder="Enter current password"
                        />
                        <button 
                          type="button"
                          className="password-toggle"
                          onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                        >
                          {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>
                    
                    <div className="password-field">
                      <label>New Password</label>
                      <div className="password-input-wrapper">
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          value={passwordForm.new_password}
                          onChange={(e) => setPasswordForm({...passwordForm, new_password: e.target.value})}
                          placeholder="Enter new password (min 6 characters)"
                        />
                        <button 
                          type="button"
                          className="password-toggle"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                        >
                          {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>
                    
                    <div className="password-field">
                      <label>Confirm New Password</label>
                      <input
                        type="password"
                        value={passwordForm.confirm_password}
                        onChange={(e) => setPasswordForm({...passwordForm, confirm_password: e.target.value})}
                        placeholder="Confirm new password"
                      />
                    </div>
                    
                    <div className="password-actions">
                      <button 
                        className="btn btn-secondary"
                        onClick={() => {
                          setShowPasswordSection(false);
                          setPasswordForm({ current_password: '', new_password: '', confirm_password: '' });
                          setPasswordError('');
                        }}
                      >
                        Cancel
                      </button>
                      <button 
                        className="btn btn-primary"
                        onClick={handleChangePassword}
                        disabled={changingPassword}
                      >
                        {changingPassword ? 'Changing...' : 'Update Password'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="profile-card stats-card">
            <div className="quick-stats">
              <div className="stat-item">
                <div className="stat-icon blue">
                  <Calendar size={20} />
                </div>
                <div className="stat-info">
                  <span className="stat-value">
                    {profile.leave_balances?.reduce((sum, lb) => sum + lb.balance, 0) || 0}
                  </span>
                  <span className="stat-label">Total Leave Days</span>
                </div>
              </div>
              <div className="stat-item">
                <div className="stat-icon green">
                  <Award size={20} />
                </div>
                <div className="stat-info">
                  <span className="stat-value">
                    {profile.hire_date 
                      ? Math.floor((new Date() - new Date(profile.hire_date)) / (365.25 * 24 * 60 * 60 * 1000))
                      : 0}
                  </span>
                  <span className="stat-label">Years at Company</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
