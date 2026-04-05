import React, { useState, useEffect } from 'react';
import { 
  Clock,
  Shield,
  Building,
  Calendar,
  CreditCard,
  Bell,
  Save,
  Plus,
  Edit2,
  Trash2,
  X,
  Mail,
  Phone,
  MapPin,
  Globe,
  CheckCircle
} from 'lucide-react';
import api from '../services/api';
import './SystemSettings.css';

const SystemSettings = () => {
  const [activeTab, setActiveTab] = useState('company');
  const [loading, setLoading] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  // Company Settings
  const [companySettings, setCompanySettings] = useState({
    name: 'Dream Bot',
    legalName: 'Dream Bot Technologies Pvt. Ltd.',
    email: 'contact@dreambot.in',
    phone: '+91 80 4567 8900',
    website: 'www.dreambot.in',
    address: '123 Tech Park, Whitefield',
    city: 'Bangalore',
    state: 'Karnataka',
    country: 'India',
    pincode: '560066',
    gstin: '29AABCD1234E1Z5',
    pan: 'AABCD1234E',
    logo: null
  });

  // Working Hours
  const [workingHours, setWorkingHours] = useState({
    monday: { enabled: true, start: '09:00', end: '18:00' },
    tuesday: { enabled: true, start: '09:00', end: '18:00' },
    wednesday: { enabled: true, start: '09:00', end: '18:00' },
    thursday: { enabled: true, start: '09:00', end: '18:00' },
    friday: { enabled: true, start: '09:00', end: '18:00' },
    saturday: { enabled: true, start: '09:00', end: '13:00' },
    sunday: { enabled: false, start: '09:00', end: '17:00' }
  });

  // Leave Policies
  const [leaveTypes, setLeaveTypes] = useState([]);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [editingLeave, setEditingLeave] = useState(null);
  const [leaveForm, setLeaveForm] = useState({
    name: '',
    code: '',
    daysPerYear: 12,
    carryForward: false,
    maxCarryForward: 0,
    isPaid: true,
    requiresApproval: true,
    color: '#3b82f6',
    genderRestriction: 'all',
    maxConsecutiveDays: 0,
    requiresAttachment: false
  });

  // Payroll Settings
  const [payrollSettings, setPayrollSettings] = useState({
    payDay: 1,
    payFrequency: 'monthly',
    currency: 'INR',
    currencySymbol: '₹',
    pfEnabled: true,
    pfPercentage: 12,
    esiEnabled: true,
    esiPercentage: 0.75,
    professionalTaxEnabled: true,
    professionalTaxAmount: 200,
    tdsEnabled: true,
    basicPercentage: 50,
    hraPercentage: 40,
    specialAllowanceEnabled: true,
    overtimeEnabled: false,
    overtimeRate: 1.5
  });

  // Security Settings
  const [securitySettings, setSecuritySettings] = useState({
    minPasswordLength: 8,
    passwordMaxAge: 90,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSpecialChars: false,
    sessionTimeout: 480,
    twoFactorAuth: false,
    singleSignOn: false,
    maxLoginAttempts: 5,
    lockoutDuration: 30,
    passwordHistory: 3,
    ipWhitelistEnabled: false,
    ipWhitelist: ''
  });

  // Notification Settings
  const [notificationSettings, setNotificationSettings] = useState({
    emailNotifications: true,
    leaveRequestEmail: true,
    leaveApprovalEmail: true,
    payslipEmail: true,
    birthdayEmail: true,
    holidayReminderEmail: true,
    attendanceAlertEmail: false,
    systemNotifications: true,
    leaveRequestSystem: true,
    leaveApprovalSystem: true,
    taskAssignmentSystem: true,
    meetingReminderSystem: true,
    announcementSystem: true,
    smtpHost: 'smtp.dreambot.in',
    smtpPort: 587,
    smtpUser: 'notifications@dreambot.in',
    smtpPassword: '********',
    senderName: 'Dream Bot HRMS',
    senderEmail: 'noreply@dreambot.in'
  });

  const tabs = [
    { id: 'company', label: 'Company', icon: Building },
    { id: 'workingHours', label: 'Working Hours', icon: Clock },
    { id: 'leavePolicies', label: 'Leave Policies', icon: Calendar },
    { id: 'payroll', label: 'Payroll', icon: CreditCard },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'notifications', label: 'Notifications', icon: Bell }
  ];

  useEffect(() => {
    fetchAllSettings();
  }, []);

  const fetchAllSettings = async () => {
    try {
      // Fetch leave types
      const leaveData = await api.getLeaveTypesSettings();
      const transformed = leaveData.map(lt => ({
        id: lt.id,
        name: lt.name,
        code: lt.code || lt.name.substring(0, 2).toUpperCase(),
        daysPerYear: lt.days_per_year || lt.daysPerYear || 12,
        carryForward: lt.carry_forward || lt.carryForward || false,
        maxCarryForward: lt.max_carry_forward || lt.maxCarryForward || 0,
        isPaid: lt.is_paid !== undefined ? lt.is_paid : true,
        requiresApproval: lt.requires_approval !== undefined ? lt.requires_approval : true,
        color: lt.color || '#3b82f6',
        genderRestriction: lt.gender_restriction || 'all',
        maxConsecutiveDays: lt.max_consecutive_days || 0,
        requiresAttachment: lt.requires_attachment || false
      }));
      setLeaveTypes(transformed);

      // Fetch working hours
      try {
        const whData = await api.getWorkingHours();
        if (whData) {
          // Transform array format [{day_of_week, is_enabled, start_time, end_time}]
          // to object format {monday: {enabled, start, end}}
          if (Array.isArray(whData)) {
            const transformed = {};
            whData.forEach(wh => {
              const dayKey = wh.day_of_week.toLowerCase();
              transformed[dayKey] = {
                enabled: wh.is_enabled,
                start: wh.start_time,
                end: wh.end_time
              };
            });
            setWorkingHours(transformed);
          } else {
            setWorkingHours(whData);
          }
        }
      } catch (e) { console.log('Working hours not configured'); }

      // Fetch payroll settings
      try {
        const payrollData = await api.getPayrollSettings();
        if (payrollData) setPayrollSettings(prev => ({ ...prev, ...payrollData }));
      } catch (e) { console.log('Payroll settings not configured'); }

      // Fetch notification settings
      try {
        const notifData = await api.getNotificationSettings();
        if (notifData) setNotificationSettings(prev => ({ ...prev, ...notifData }));
      } catch (e) { console.log('Notification settings not configured'); }

      // Fetch security settings
      try {
        const secData = await api.getSecuritySettings();
        if (secData) setSecuritySettings(prev => ({ ...prev, ...secData }));
      } catch (e) { console.log('Security settings not configured'); }

    } catch (error) {
      console.error('Error fetching settings:', error);
    }
  };

  const toggleWorkingDay = (day) => {
    setWorkingHours(prev => ({
      ...prev,
      [day]: { ...prev[day], enabled: !prev[day].enabled }
    }));
  };

  const toggleSecuritySetting = (setting) => {
    setSecuritySettings(prev => ({
      ...prev,
      [setting]: !prev[setting]
    }));
  };

  const toggleNotificationSetting = (setting) => {
    setNotificationSettings(prev => ({
      ...prev,
      [setting]: !prev[setting]
    }));
  };

  const handleSaveSettings = async () => {
    setLoading(true);
    try {
      const savePromises = [];

      // Save working hours
      savePromises.push(
        api.updateWorkingHours(workingHours)
          .catch(e => console.error('Error saving working hours:', e))
      );

      // Save payroll settings
      savePromises.push(
        api.updatePayrollSettings(payrollSettings)
          .catch(e => console.error('Error saving payroll:', e))
      );

      // Save notification settings
      savePromises.push(
        api.updateNotificationSettings(notificationSettings)
          .catch(e => console.error('Error saving notifications:', e))
      );

      // Save security settings
      savePromises.push(
        api.updateSecuritySettings(securitySettings)
          .catch(e => console.error('Error saving security:', e))
      );

      await Promise.all(savePromises);
      setSaveMessage('All settings saved successfully!');
      setTimeout(() => setSaveMessage(''), 3000);
    } catch (error) {
      console.error('Error saving settings:', error);
      setSaveMessage('Error saving settings');
      setTimeout(() => setSaveMessage(''), 3000);
    } finally {
      setLoading(false);
    }
  };

  const handleAddLeaveType = () => {
    setEditingLeave(null);
    setLeaveForm({
      name: '',
      code: '',
      daysPerYear: 12,
      carryForward: false,
      maxCarryForward: 0,
      isPaid: true,
      requiresApproval: true,
      color: '#3b82f6',
      genderRestriction: 'all',
      maxConsecutiveDays: 0,
      requiresAttachment: false
    });
    setShowLeaveModal(true);
  };

  const handleEditLeaveType = (leave) => {
    setEditingLeave(leave);
    setLeaveForm({
      name: leave.name,
      code: leave.code,
      daysPerYear: leave.daysPerYear,
      carryForward: leave.carryForward,
      maxCarryForward: leave.maxCarryForward || 0,
      isPaid: leave.isPaid,
      requiresApproval: leave.requiresApproval,
      color: leave.color || '#3b82f6',
      genderRestriction: leave.genderRestriction || 'all',
      maxConsecutiveDays: leave.maxConsecutiveDays || 0,
      requiresAttachment: leave.requiresAttachment || false
    });
    setShowLeaveModal(true);
  };

  const handleDeleteLeaveType = async (leaveId) => {
    if (window.confirm('Are you sure you want to delete this leave type? This will remove all employee leave balances for this type.')) {
      try {
        await api.deleteLeaveType(leaveId);
        setLeaveTypes(prev => prev.filter(l => l.id !== leaveId));
        setSaveMessage('Leave type deleted successfully!');
        setTimeout(() => setSaveMessage(''), 3000);
      } catch (error) {
        console.error('Error deleting leave type:', error);
        setSaveMessage('Error deleting leave type');
        setTimeout(() => setSaveMessage(''), 3000);
      }
    }
  };

  const handleSaveLeaveType = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      // Transform to snake_case for backend
      const apiData = {
        name: leaveForm.name,
        code: leaveForm.code,
        days_per_year: leaveForm.daysPerYear,
        carry_forward: leaveForm.carryForward,
        max_carry_forward: leaveForm.maxCarryForward,
        is_paid: leaveForm.isPaid,
        requires_approval: leaveForm.requiresApproval,
        color: leaveForm.color,
        gender_restriction: leaveForm.genderRestriction || 'all',
        max_consecutive_days: leaveForm.maxConsecutiveDays || 0,
        requires_attachment: leaveForm.requiresAttachment || false
      };

      if (editingLeave) {
        // Update existing leave type
        const result = await api.updateLeaveType(editingLeave.id, apiData);
        setLeaveTypes(prev => prev.map(l => 
          l.id === editingLeave.id ? {
            ...l,
            ...leaveForm
          } : l
        ));
        setSaveMessage('Leave type updated! All employee balances synced.');
      } else {
        // Create new leave type
        const result = await api.createLeaveType(apiData);
        const newLeave = {
          id: result.id,
          ...leaveForm
        };
        setLeaveTypes(prev => [...prev, newLeave]);
        setSaveMessage('Leave type created! Balances added for all employees.');
      }
      setShowLeaveModal(false);
      setTimeout(() => setSaveMessage(''), 3000);
    } catch (error) {
      console.error('Error saving leave type:', error);
      setSaveMessage('Error saving leave type');
      setTimeout(() => setSaveMessage(''), 3000);
    } finally {
      setLoading(false);
    }
  };

  const days = [
    { key: 'monday', label: 'Monday' },
    { key: 'tuesday', label: 'Tuesday' },
    { key: 'wednesday', label: 'Wednesday' },
    { key: 'thursday', label: 'Thursday' },
    { key: 'friday', label: 'Friday' },
    { key: 'saturday', label: 'Saturday' },
    { key: 'sunday', label: 'Sunday' }
  ];

  const leaveColors = [
    '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'
  ];

  return (
    <div className="system-settings-page">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1>System Settings</h1>
          <p>Configure system-wide settings and preferences</p>
        </div>
        <button className="btn-primary" onClick={handleSaveSettings} disabled={loading}>
          <Save size={16} />
          {loading ? 'Saving...' : 'Save All Settings'}
        </button>
      </div>

      {saveMessage && (
        <div className={`save-message ${saveMessage.includes('Error') ? 'error' : 'success'}`}>
          <CheckCircle size={16} />
          {saveMessage}
        </div>
      )}

      {/* Settings Card */}
      <div className="card settings-card">
        {/* Tabs */}
        <div className="settings-tabs">
          {tabs.map((tab) => {
            const IconComponent = tab.icon;
            return (
              <button 
                key={tab.id}
                className={`settings-tab ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <IconComponent size={16} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Company Tab */}
        {activeTab === 'company' && (
          <div className="settings-content">
            <div className="section-header">
              <div className="section-icon">
                <Building size={20} />
              </div>
              <div>
                <h2>Company Information</h2>
                <p>Update your company details and branding</p>
              </div>
            </div>

            <div className="settings-form">
              <div className="form-row">
                <div className="form-group">
                  <label>Company Name</label>
                  <input 
                    type="text" 
                    value={companySettings.name}
                    onChange={(e) => setCompanySettings(prev => ({...prev, name: e.target.value}))}
                  />
                </div>
                <div className="form-group">
                  <label>Legal Name</label>
                  <input 
                    type="text" 
                    value={companySettings.legalName}
                    onChange={(e) => setCompanySettings(prev => ({...prev, legalName: e.target.value}))}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label><Mail size={14} /> Email</label>
                  <input 
                    type="email" 
                    value={companySettings.email}
                    onChange={(e) => setCompanySettings(prev => ({...prev, email: e.target.value}))}
                  />
                </div>
                <div className="form-group">
                  <label><Phone size={14} /> Phone</label>
                  <input 
                    type="tel" 
                    value={companySettings.phone}
                    onChange={(e) => setCompanySettings(prev => ({...prev, phone: e.target.value}))}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label><Globe size={14} /> Website</label>
                  <input 
                    type="text" 
                    value={companySettings.website}
                    onChange={(e) => setCompanySettings(prev => ({...prev, website: e.target.value}))}
                  />
                </div>
              </div>

              <div className="form-divider">
                <span>Address Information</span>
              </div>

              <div className="form-row">
                <div className="form-group full-width">
                  <label><MapPin size={14} /> Street Address</label>
                  <input 
                    type="text" 
                    value={companySettings.address}
                    onChange={(e) => setCompanySettings(prev => ({...prev, address: e.target.value}))}
                  />
                </div>
              </div>

              <div className="form-row four-col">
                <div className="form-group">
                  <label>City</label>
                  <input 
                    type="text" 
                    value={companySettings.city}
                    onChange={(e) => setCompanySettings(prev => ({...prev, city: e.target.value}))}
                  />
                </div>
                <div className="form-group">
                  <label>State</label>
                  <input 
                    type="text" 
                    value={companySettings.state}
                    onChange={(e) => setCompanySettings(prev => ({...prev, state: e.target.value}))}
                  />
                </div>
                <div className="form-group">
                  <label>PIN Code</label>
                  <input 
                    type="text" 
                    value={companySettings.pincode}
                    onChange={(e) => setCompanySettings(prev => ({...prev, pincode: e.target.value}))}
                  />
                </div>
                <div className="form-group">
                  <label>Country</label>
                  <input 
                    type="text" 
                    value={companySettings.country}
                    onChange={(e) => setCompanySettings(prev => ({...prev, country: e.target.value}))}
                  />
                </div>
              </div>

              <div className="form-divider">
                <span>Tax Information</span>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>GSTIN</label>
                  <input 
                    type="text" 
                    value={companySettings.gstin}
                    onChange={(e) => setCompanySettings(prev => ({...prev, gstin: e.target.value}))}
                  />
                </div>
                <div className="form-group">
                  <label>PAN</label>
                  <input 
                    type="text" 
                    value={companySettings.pan}
                    onChange={(e) => setCompanySettings(prev => ({...prev, pan: e.target.value}))}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Working Hours Tab */}
        {activeTab === 'workingHours' && (
          <div className="settings-content">
            <div className="section-header">
              <div className="section-icon">
                <Clock size={20} />
              </div>
              <div>
                <h2>Working Hours Configuration</h2>
                <p>Set standard working hours for each day of the week</p>
              </div>
            </div>

            <div className="working-hours-list">
              {days.map((day) => (
                <div className="working-hours-row" key={day.key}>
                  <div className="day-toggle">
                    <label className="toggle-switch">
                      <input 
                        type="checkbox" 
                        checked={workingHours[day.key].enabled}
                        onChange={() => toggleWorkingDay(day.key)}
                      />
                      <span className="toggle-slider"></span>
                    </label>
                    <span className="day-label">{day.label}</span>
                  </div>
                  
                  {workingHours[day.key].enabled && (
                    <div className="time-inputs">
                      <div className="time-input">
                        <input 
                          type="time" 
                          value={workingHours[day.key].start}
                          onChange={(e) => setWorkingHours(prev => ({
                            ...prev,
                            [day.key]: { ...prev[day.key], start: e.target.value }
                          }))}
                        />
                        <Clock size={16} className="time-icon" />
                      </div>
                      <span className="time-separator">to</span>
                      <div className="time-input">
                        <input 
                          type="time" 
                          value={workingHours[day.key].end}
                          onChange={(e) => setWorkingHours(prev => ({
                            ...prev,
                            [day.key]: { ...prev[day.key], end: e.target.value }
                          }))}
                        />
                        <Clock size={16} className="time-icon" />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Leave Policies Tab */}
        {activeTab === 'leavePolicies' && (
          <div className="settings-content">
            <div className="section-header">
              <div className="section-icon">
                <Calendar size={20} />
              </div>
              <div>
                <h2>Leave Policies</h2>
                <p>Configure leave types, quotas, and carry forward rules</p>
              </div>
              <button className="btn-primary" onClick={handleAddLeaveType}>
                <Plus size={16} />
                Add Leave Type
              </button>
            </div>

            <div className="leave-types-grid">
              {leaveTypes.map((leave) => (
                <div className="leave-type-card" key={leave.id}>
                  <div className="leave-type-header">
                    <div className="leave-color" style={{ backgroundColor: leave.color || '#3b82f6' }}></div>
                    <div className="leave-info">
                      <h3>{leave.name}</h3>
                      <span className="leave-code">{leave.code}</span>
                    </div>
                    <div className="leave-actions">
                      <button className="btn-icon" onClick={() => handleEditLeaveType(leave)}>
                        <Edit2 size={14} />
                      </button>
                      <button className="btn-icon danger" onClick={() => handleDeleteLeaveType(leave.id)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <div className="leave-type-details">
                    <div className="leave-stat">
                      <span className="stat-value">{leave.daysPerYear}</span>
                      <span className="stat-label">Days/Year</span>
                    </div>
                    <div className="leave-stat">
                      <span className="stat-value">{leave.carryForward ? `${leave.maxCarryForward}` : 'No'}</span>
                      <span className="stat-label">Carry Forward</span>
                    </div>
                    <div className="leave-badges">
                      {leave.isPaid && <span className="badge badge-success">Paid</span>}
                      {leave.requiresApproval && <span className="badge badge-warning">Approval Required</span>}
                      {leave.genderRestriction === 'female_only' && <span className="badge badge-pink">Female Only</span>}
                      {leave.genderRestriction === 'male_only' && <span className="badge badge-teal">Male Only</span>}
                      {leave.maxConsecutiveDays > 0 && <span className="badge badge-orange">Max {leave.maxConsecutiveDays} day{leave.maxConsecutiveDays > 1 ? 's' : ''} consecutive</span>}
                      {leave.requiresAttachment && <span className="badge badge-red">Attachment Required</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Payroll Tab */}
        {activeTab === 'payroll' && (
          <div className="settings-content">
            <div className="section-header">
              <div className="section-icon">
                <CreditCard size={20} />
              </div>
              <div>
                <h2>Payroll Settings</h2>
                <p>Configure payroll processing, deductions, and allowances</p>
              </div>
            </div>

            <div className="settings-section">
              <h3>Pay Schedule</h3>
              <div className="form-row">
                <div className="form-group">
                  <label>Pay Day</label>
                  <select 
                    value={payrollSettings.payDay}
                    onChange={(e) => setPayrollSettings(prev => ({...prev, payDay: parseInt(e.target.value)}))}
                  >
                    {[...Array(28)].map((_, i) => (
                      <option key={i+1} value={i+1}>{i+1}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Pay Frequency</label>
                  <select 
                    value={payrollSettings.payFrequency}
                    onChange={(e) => setPayrollSettings(prev => ({...prev, payFrequency: e.target.value}))}
                  >
                    <option value="monthly">Monthly</option>
                    <option value="bi-weekly">Bi-Weekly</option>
                    <option value="weekly">Weekly</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Currency</label>
                  <select 
                    value={payrollSettings.currency}
                    onChange={(e) => setPayrollSettings(prev => ({...prev, currency: e.target.value}))}
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="settings-section">
              <h3>Salary Structure</h3>
              <div className="form-row">
                <div className="form-group">
                  <label>Basic Salary %</label>
                  <input 
                    type="number" 
                    value={payrollSettings.basicPercentage}
                    onChange={(e) => setPayrollSettings(prev => ({...prev, basicPercentage: parseInt(e.target.value)}))}
                    min="0" max="100"
                  />
                </div>
                <div className="form-group">
                  <label>HRA %</label>
                  <input 
                    type="number" 
                    value={payrollSettings.hraPercentage}
                    onChange={(e) => setPayrollSettings(prev => ({...prev, hraPercentage: parseInt(e.target.value)}))}
                    min="0" max="100"
                  />
                </div>
              </div>

              <div className="settings-toggles">
                <div className="setting-toggle-row">
                  <span>Enable Special Allowances</span>
                  <label className="toggle-switch">
                    <input 
                      type="checkbox" 
                      checked={payrollSettings.specialAllowanceEnabled}
                      onChange={() => setPayrollSettings(prev => ({...prev, specialAllowanceEnabled: !prev.specialAllowanceEnabled}))}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
                <div className="setting-toggle-row">
                  <span>Enable Overtime Pay</span>
                  <label className="toggle-switch">
                    <input 
                      type="checkbox" 
                      checked={payrollSettings.overtimeEnabled}
                      onChange={() => setPayrollSettings(prev => ({...prev, overtimeEnabled: !prev.overtimeEnabled}))}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
                {payrollSettings.overtimeEnabled && (
                  <div className="form-group inline">
                    <label>Overtime Rate (x)</label>
                    <input 
                      type="number" 
                      step="0.1"
                      value={payrollSettings.overtimeRate}
                      onChange={(e) => setPayrollSettings(prev => ({...prev, overtimeRate: parseFloat(e.target.value)}))}
                      className="small-input"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="settings-section">
              <h3>Statutory Deductions</h3>
              <div className="settings-toggles">
                <div className="setting-toggle-row with-value">
                  <div>
                    <span className="toggle-title">Provident Fund (PF)</span>
                    <span className="toggle-description">Employer contributes 12% to EPF</span>
                  </div>
                  <div className="toggle-with-input">
                    <label className="toggle-switch">
                      <input 
                        type="checkbox" 
                        checked={payrollSettings.pfEnabled}
                        onChange={() => setPayrollSettings(prev => ({...prev, pfEnabled: !prev.pfEnabled}))}
                      />
                      <span className="toggle-slider"></span>
                    </label>
                    {payrollSettings.pfEnabled && (
                      <input 
                        type="number" 
                        value={payrollSettings.pfPercentage}
                        onChange={(e) => setPayrollSettings(prev => ({...prev, pfPercentage: parseFloat(e.target.value)}))}
                        className="small-input"
                      />
                    )}
                  </div>
                </div>

                <div className="setting-toggle-row with-value">
                  <div>
                    <span className="toggle-title">ESI Contribution</span>
                    <span className="toggle-description">Employee State Insurance</span>
                  </div>
                  <div className="toggle-with-input">
                    <label className="toggle-switch">
                      <input 
                        type="checkbox" 
                        checked={payrollSettings.esiEnabled}
                        onChange={() => setPayrollSettings(prev => ({...prev, esiEnabled: !prev.esiEnabled}))}
                      />
                      <span className="toggle-slider"></span>
                    </label>
                    {payrollSettings.esiEnabled && (
                      <input 
                        type="number" 
                        step="0.01"
                        value={payrollSettings.esiPercentage}
                        onChange={(e) => setPayrollSettings(prev => ({...prev, esiPercentage: parseFloat(e.target.value)}))}
                        className="small-input"
                      />
                    )}
                  </div>
                </div>

                <div className="setting-toggle-row with-value">
                  <div>
                    <span className="toggle-title">Professional Tax</span>
                    <span className="toggle-description">State-level professional tax</span>
                  </div>
                  <div className="toggle-with-input">
                    <label className="toggle-switch">
                      <input 
                        type="checkbox" 
                        checked={payrollSettings.professionalTaxEnabled}
                        onChange={() => setPayrollSettings(prev => ({...prev, professionalTaxEnabled: !prev.professionalTaxEnabled}))}
                      />
                      <span className="toggle-slider"></span>
                    </label>
                    {payrollSettings.professionalTaxEnabled && (
                      <input 
                        type="number" 
                        value={payrollSettings.professionalTaxAmount}
                        onChange={(e) => setPayrollSettings(prev => ({...prev, professionalTaxAmount: parseFloat(e.target.value)}))}
                        className="small-input"
                      />
                    )}
                  </div>
                </div>

                <div className="setting-toggle-row">
                  <div>
                    <span className="toggle-title">TDS Deduction</span>
                    <span className="toggle-description">Tax Deducted at Source</span>
                  </div>
                  <label className="toggle-switch">
                    <input 
                      type="checkbox" 
                      checked={payrollSettings.tdsEnabled}
                      onChange={() => setPayrollSettings(prev => ({...prev, tdsEnabled: !prev.tdsEnabled}))}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Security Tab */}
        {activeTab === 'security' && (
          <div className="settings-content">
            <div className="section-header">
              <div className="section-icon">
                <Shield size={20} />
              </div>
              <div>
                <h2>Security & Authentication</h2>
                <p>Configure security policies and authentication settings</p>
              </div>
            </div>

            <div className="settings-section">
              <h3>Password Policy</h3>
              
              <div className="form-row">
                <div className="form-group">
                  <label>Minimum Length</label>
                  <input 
                    type="number" 
                    value={securitySettings.minPasswordLength}
                    onChange={(e) => setSecuritySettings(prev => ({
                      ...prev,
                      minPasswordLength: parseInt(e.target.value)
                    }))}
                  />
                </div>
                <div className="form-group">
                  <label>Password Max Age (Days)</label>
                  <input 
                    type="number" 
                    value={securitySettings.passwordMaxAge}
                    onChange={(e) => setSecuritySettings(prev => ({
                      ...prev,
                      passwordMaxAge: parseInt(e.target.value)
                    }))}
                  />
                </div>
                <div className="form-group">
                  <label>Password History</label>
                  <input 
                    type="number" 
                    value={securitySettings.passwordHistory}
                    onChange={(e) => setSecuritySettings(prev => ({
                      ...prev,
                      passwordHistory: parseInt(e.target.value)
                    }))}
                  />
                </div>
              </div>

              <div className="settings-toggles">
                <div className="setting-toggle-row">
                  <span>Require Uppercase Letters</span>
                  <label className="toggle-switch">
                    <input 
                      type="checkbox" 
                      checked={securitySettings.requireUppercase}
                      onChange={() => toggleSecuritySetting('requireUppercase')}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
                <div className="setting-toggle-row">
                  <span>Require Lowercase Letters</span>
                  <label className="toggle-switch">
                    <input 
                      type="checkbox" 
                      checked={securitySettings.requireLowercase}
                      onChange={() => toggleSecuritySetting('requireLowercase')}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
                <div className="setting-toggle-row">
                  <span>Require Numbers</span>
                  <label className="toggle-switch">
                    <input 
                      type="checkbox" 
                      checked={securitySettings.requireNumbers}
                      onChange={() => toggleSecuritySetting('requireNumbers')}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
                <div className="setting-toggle-row">
                  <span>Require Special Characters</span>
                  <label className="toggle-switch">
                    <input 
                      type="checkbox" 
                      checked={securitySettings.requireSpecialChars}
                      onChange={() => toggleSecuritySetting('requireSpecialChars')}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
              </div>
            </div>

            <div className="settings-section">
              <h3>Session & Access Control</h3>
              
              <div className="form-row">
                <div className="form-group">
                  <label>Session Timeout (Minutes)</label>
                  <input 
                    type="number" 
                    value={securitySettings.sessionTimeout}
                    onChange={(e) => setSecuritySettings(prev => ({
                      ...prev,
                      sessionTimeout: parseInt(e.target.value)
                    }))}
                  />
                </div>
                <div className="form-group">
                  <label>Max Login Attempts</label>
                  <input 
                    type="number" 
                    value={securitySettings.maxLoginAttempts}
                    onChange={(e) => setSecuritySettings(prev => ({
                      ...prev,
                      maxLoginAttempts: parseInt(e.target.value)
                    }))}
                  />
                </div>
                <div className="form-group">
                  <label>Lockout Duration (Minutes)</label>
                  <input 
                    type="number" 
                    value={securitySettings.lockoutDuration}
                    onChange={(e) => setSecuritySettings(prev => ({
                      ...prev,
                      lockoutDuration: parseInt(e.target.value)
                    }))}
                  />
                </div>
              </div>

              <div className="settings-toggles">
                <div className="setting-toggle-row">
                  <div>
                    <span className="toggle-title">Two-Factor Authentication</span>
                    <span className="toggle-description">Require 2FA for all users</span>
                  </div>
                  <label className="toggle-switch">
                    <input 
                      type="checkbox" 
                      checked={securitySettings.twoFactorAuth}
                      onChange={() => toggleSecuritySetting('twoFactorAuth')}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
                <div className="setting-toggle-row">
                  <div>
                    <span className="toggle-title">Single Sign-On (SSO)</span>
                    <span className="toggle-description">Enable SSO integration</span>
                  </div>
                  <label className="toggle-switch">
                    <input 
                      type="checkbox" 
                      checked={securitySettings.singleSignOn}
                      onChange={() => toggleSecuritySetting('singleSignOn')}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
                <div className="setting-toggle-row">
                  <div>
                    <span className="toggle-title">IP Whitelist</span>
                    <span className="toggle-description">Restrict access to specific IPs</span>
                  </div>
                  <label className="toggle-switch">
                    <input 
                      type="checkbox" 
                      checked={securitySettings.ipWhitelistEnabled}
                      onChange={() => toggleSecuritySetting('ipWhitelistEnabled')}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
              </div>

              {securitySettings.ipWhitelistEnabled && (
                <div className="form-group full-width">
                  <label>Allowed IP Addresses (comma-separated)</label>
                  <textarea
                    value={securitySettings.ipWhitelist}
                    onChange={(e) => setSecuritySettings(prev => ({...prev, ipWhitelist: e.target.value}))}
                    placeholder="192.168.1.1, 10.0.0.0/24"
                    rows={3}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Notifications Tab */}
        {activeTab === 'notifications' && (
          <div className="settings-content">
            <div className="section-header">
              <div className="section-icon">
                <Bell size={20} />
              </div>
              <div>
                <h2>Notification Preferences</h2>
                <p>Configure email and system notifications</p>
              </div>
            </div>

            <div className="settings-section">
              <h3>Email Notifications</h3>
              <div className="settings-toggles">
                <div className="setting-toggle-row">
                  <div>
                    <span className="toggle-title">Enable Email Notifications</span>
                    <span className="toggle-description">Master switch for all email notifications</span>
                  </div>
                  <label className="toggle-switch">
                    <input 
                      type="checkbox" 
                      checked={notificationSettings.emailNotifications}
                      onChange={() => toggleNotificationSetting('emailNotifications')}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>

                {notificationSettings.emailNotifications && (
                  <>
                    <div className="setting-toggle-row sub-setting">
                      <span>Leave Request Submitted</span>
                      <label className="toggle-switch">
                        <input 
                          type="checkbox" 
                          checked={notificationSettings.leaveRequestEmail}
                          onChange={() => toggleNotificationSetting('leaveRequestEmail')}
                        />
                        <span className="toggle-slider"></span>
                      </label>
                    </div>
                    <div className="setting-toggle-row sub-setting">
                      <span>Leave Request Approved/Rejected</span>
                      <label className="toggle-switch">
                        <input 
                          type="checkbox" 
                          checked={notificationSettings.leaveApprovalEmail}
                          onChange={() => toggleNotificationSetting('leaveApprovalEmail')}
                        />
                        <span className="toggle-slider"></span>
                      </label>
                    </div>
                    <div className="setting-toggle-row sub-setting">
                      <span>Monthly Payslip</span>
                      <label className="toggle-switch">
                        <input 
                          type="checkbox" 
                          checked={notificationSettings.payslipEmail}
                          onChange={() => toggleNotificationSetting('payslipEmail')}
                        />
                        <span className="toggle-slider"></span>
                      </label>
                    </div>
                    <div className="setting-toggle-row sub-setting">
                      <span>Birthday Wishes</span>
                      <label className="toggle-switch">
                        <input 
                          type="checkbox" 
                          checked={notificationSettings.birthdayEmail}
                          onChange={() => toggleNotificationSetting('birthdayEmail')}
                        />
                        <span className="toggle-slider"></span>
                      </label>
                    </div>
                    <div className="setting-toggle-row sub-setting">
                      <span>Holiday Reminders</span>
                      <label className="toggle-switch">
                        <input 
                          type="checkbox" 
                          checked={notificationSettings.holidayReminderEmail}
                          onChange={() => toggleNotificationSetting('holidayReminderEmail')}
                        />
                        <span className="toggle-slider"></span>
                      </label>
                    </div>
                    <div className="setting-toggle-row sub-setting">
                      <span>Attendance Alerts</span>
                      <label className="toggle-switch">
                        <input 
                          type="checkbox" 
                          checked={notificationSettings.attendanceAlertEmail}
                          onChange={() => toggleNotificationSetting('attendanceAlertEmail')}
                        />
                        <span className="toggle-slider"></span>
                      </label>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="settings-section">
              <h3>System Notifications</h3>
              <div className="settings-toggles">
                <div className="setting-toggle-row">
                  <div>
                    <span className="toggle-title">Enable System Notifications</span>
                    <span className="toggle-description">In-app notification alerts</span>
                  </div>
                  <label className="toggle-switch">
                    <input 
                      type="checkbox" 
                      checked={notificationSettings.systemNotifications}
                      onChange={() => toggleNotificationSetting('systemNotifications')}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>

                {notificationSettings.systemNotifications && (
                  <>
                    <div className="setting-toggle-row sub-setting">
                      <span>Leave Requests</span>
                      <label className="toggle-switch">
                        <input 
                          type="checkbox" 
                          checked={notificationSettings.leaveRequestSystem}
                          onChange={() => toggleNotificationSetting('leaveRequestSystem')}
                        />
                        <span className="toggle-slider"></span>
                      </label>
                    </div>
                    <div className="setting-toggle-row sub-setting">
                      <span>Leave Approvals</span>
                      <label className="toggle-switch">
                        <input 
                          type="checkbox" 
                          checked={notificationSettings.leaveApprovalSystem}
                          onChange={() => toggleNotificationSetting('leaveApprovalSystem')}
                        />
                        <span className="toggle-slider"></span>
                      </label>
                    </div>
                    <div className="setting-toggle-row sub-setting">
                      <span>Task Assignments</span>
                      <label className="toggle-switch">
                        <input 
                          type="checkbox" 
                          checked={notificationSettings.taskAssignmentSystem}
                          onChange={() => toggleNotificationSetting('taskAssignmentSystem')}
                        />
                        <span className="toggle-slider"></span>
                      </label>
                    </div>
                    <div className="setting-toggle-row sub-setting">
                      <span>Meeting Reminders</span>
                      <label className="toggle-switch">
                        <input 
                          type="checkbox" 
                          checked={notificationSettings.meetingReminderSystem}
                          onChange={() => toggleNotificationSetting('meetingReminderSystem')}
                        />
                        <span className="toggle-slider"></span>
                      </label>
                    </div>
                    <div className="setting-toggle-row sub-setting">
                      <span>Company Announcements</span>
                      <label className="toggle-switch">
                        <input 
                          type="checkbox" 
                          checked={notificationSettings.announcementSystem}
                          onChange={() => toggleNotificationSetting('announcementSystem')}
                        />
                        <span className="toggle-slider"></span>
                      </label>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="settings-section">
              <h3>Email Server Configuration (SMTP)</h3>
              <div className="form-row">
                <div className="form-group">
                  <label>SMTP Host</label>
                  <input 
                    type="text" 
                    value={notificationSettings.smtpHost}
                    onChange={(e) => setNotificationSettings(prev => ({...prev, smtpHost: e.target.value}))}
                  />
                </div>
                <div className="form-group">
                  <label>SMTP Port</label>
                  <input 
                    type="number" 
                    value={notificationSettings.smtpPort}
                    onChange={(e) => setNotificationSettings(prev => ({...prev, smtpPort: parseInt(e.target.value)}))}
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>SMTP Username</label>
                  <input 
                    type="text" 
                    value={notificationSettings.smtpUser}
                    onChange={(e) => setNotificationSettings(prev => ({...prev, smtpUser: e.target.value}))}
                  />
                </div>
                <div className="form-group">
                  <label>SMTP Password</label>
                  <input 
                    type="password" 
                    value={notificationSettings.smtpPassword}
                    onChange={(e) => setNotificationSettings(prev => ({...prev, smtpPassword: e.target.value}))}
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Sender Name</label>
                  <input 
                    type="text" 
                    value={notificationSettings.senderName}
                    onChange={(e) => setNotificationSettings(prev => ({...prev, senderName: e.target.value}))}
                  />
                </div>
                <div className="form-group">
                  <label>Sender Email</label>
                  <input 
                    type="email" 
                    value={notificationSettings.senderEmail}
                    onChange={(e) => setNotificationSettings(prev => ({...prev, senderEmail: e.target.value}))}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Leave Type Modal */}
      {showLeaveModal && (
        <div className="modal-overlay" onClick={() => setShowLeaveModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editingLeave ? 'Edit Leave Type' : 'Add Leave Type'}</h2>
              <button className="modal-close" onClick={() => setShowLeaveModal(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveLeaveType}>
              <div className="form-row">
                <div className="form-group">
                  <label>Leave Name *</label>
                  <input 
                    type="text" 
                    value={leaveForm.name}
                    onChange={(e) => setLeaveForm(prev => ({...prev, name: e.target.value}))}
                    placeholder="e.g., Casual Leave"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Code *</label>
                  <input 
                    type="text" 
                    value={leaveForm.code}
                    onChange={(e) => setLeaveForm(prev => ({...prev, code: e.target.value.toUpperCase()}))}
                    placeholder="e.g., CL"
                    maxLength={4}
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Days Per Year *</label>
                  <input 
                    type="number" 
                    value={leaveForm.daysPerYear}
                    onChange={(e) => setLeaveForm(prev => ({...prev, daysPerYear: parseInt(e.target.value)}))}
                    min="0"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Color</label>
                  <div className="color-picker">
                    {leaveColors.map(color => (
                      <button 
                        key={color}
                        type="button"
                        className={`color-option ${leaveForm.color === color ? 'selected' : ''}`}
                        style={{ backgroundColor: color }}
                        onClick={() => setLeaveForm(prev => ({...prev, color}))}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Applicable To (Gender)</label>
                  <select
                    value={leaveForm.genderRestriction}
                    onChange={(e) => setLeaveForm(prev => ({...prev, genderRestriction: e.target.value}))}
                  >
                    <option value="all">All Employees</option>
                    <option value="female_only">Female Employees Only</option>
                    <option value="male_only">Male Employees Only</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Max Consecutive Days <small style={{color:'#64748b'}}>(0 = no limit)</small></label>
                  <input
                    type="number"
                    value={leaveForm.maxConsecutiveDays}
                    onChange={(e) => setLeaveForm(prev => ({...prev, maxConsecutiveDays: parseInt(e.target.value) || 0}))}
                    min="0"
                    placeholder="0 = unlimited"
                  />
                </div>
              </div>

              <div className="form-row checkboxes">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={leaveForm.requiresAttachment}
                    onChange={(e) => setLeaveForm(prev => ({...prev, requiresAttachment: e.target.checked}))}
                  />
                  Require Document / Certificate Upload
                </label>
              </div>

              <div className="form-row checkboxes">
                <label className="checkbox-label">
                  <input 
                    type="checkbox" 
                    checked={leaveForm.isPaid}
                    onChange={(e) => setLeaveForm(prev => ({...prev, isPaid: e.target.checked}))}
                  />
                  Paid Leave
                </label>
                <label className="checkbox-label">
                  <input 
                    type="checkbox" 
                    checked={leaveForm.requiresApproval}
                    onChange={(e) => setLeaveForm(prev => ({...prev, requiresApproval: e.target.checked}))}
                  />
                  Requires Approval
                </label>
                <label className="checkbox-label">
                  <input 
                    type="checkbox" 
                    checked={leaveForm.carryForward}
                    onChange={(e) => setLeaveForm(prev => ({...prev, carryForward: e.target.checked}))}
                  />
                  Allow Carry Forward
                </label>
              </div>

              {leaveForm.carryForward && (
                <div className="form-group">
                  <label>Max Carry Forward Days</label>
                  <input 
                    type="number" 
                    value={leaveForm.maxCarryForward}
                    onChange={(e) => setLeaveForm(prev => ({...prev, maxCarryForward: parseInt(e.target.value)}))}
                    min="0"
                  />
                </div>
              )}

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowLeaveModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  {editingLeave ? 'Save Changes' : 'Add Leave Type'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SystemSettings;
