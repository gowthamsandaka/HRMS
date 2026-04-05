import React, { useState, useEffect, useCallback } from 'react';
import { 
  Calendar,
  Plus,
  Check,
  X,
  Clock,
  DollarSign,
  TrendingUp,
  Users,
  AlertCircle,
  CalendarDays,
  RefreshCw,
  FileText,
  ChevronDown,
  Info,
  Briefcase,
  Heart,
  Sun,
  Coffee,
  Baby,
  Gift,
  Zap
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './LeaveManagement.css';

const LeaveManagement = () => {
  const { user: authUser, isAdmin, isManager } = useAuth();
  const [leaveTypes, setLeaveTypes] = useState([]);
  const [eligibleLeaveTypes, setEligibleLeaveTypes] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [leaveSummary, setLeaveSummary] = useState(null);
  const [myBalances, setMyBalances] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [subordinateIds, setSubordinateIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [activeTab, setActiveTab] = useState('requests');
  const [filterStatus, setFilterStatus] = useState('all');
  const [refreshing, setRefreshing] = useState(false);
  
  // Current user from auth context
  const currentUserId = authUser?.employee_id || 1;
  
  // Form state
  const [leaveForm, setLeaveForm] = useState({
    employee_id: currentUserId,
    leave_type_id: '',
    start_date: '',
    end_date: '',
    reason: '',
    half_day: false,
    half_day_type: 'first_half'
  });
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [leaveAttachment, setLeaveAttachment] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      const roleId = authUser?.role_id || 3;
      const fetchPromises = [
        fetch('http://localhost:5000/api/leave-types'),
        fetch('http://localhost:5000/api/leave-requests'),
        fetch(`http://localhost:5000/api/leave-summary?user_id=${currentUserId}&role_id=${roleId}`),
        fetch(`http://localhost:5000/api/leave-balances/${currentUserId}`),
        fetch('http://localhost:5000/api/employees'),
        fetch(`http://localhost:5000/api/leave-types/eligible/${currentUserId}`)
      ];
      
      // If manager, also fetch their team to get subordinate IDs
      if (isManager() && !isAdmin() && currentUserId) {
        fetchPromises.push(fetch(`http://localhost:5000/api/employees/my-team/${currentUserId}`));
      }
      
      const responses = await Promise.all(fetchPromises);
      
      const types = await responses[0].json();
      const requests = await responses[1].json();
      const summary = await responses[2].json();
      const balances = await responses[3].json();
      const emps = await responses[4].json();
      const eligibleTypes = await responses[5].json();
      
      // If manager, get subordinate IDs
      if (isManager() && !isAdmin() && responses[6]) {
        const teamData = await responses[6].json();
        setSubordinateIds(teamData.subordinateIds || []);
      }
      
      setLeaveTypes(types);
      setEligibleLeaveTypes(eligibleTypes);
      setLeaveRequests(requests);
      setLeaveSummary(summary);
      setMyBalances(balances);
      setEmployees(emps.filter(e => e.status === 'active'));
      setLoading(false);
    } catch (error) {
      console.error('Error fetching data:', error);
      setLoading(false);
    }
  }, [currentUserId, isManager, isAdmin, authUser]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const getLeaveIcon = (typeName) => {
    const name = typeName.toLowerCase();
    if (name.includes('sick')) return <Heart size={20} />;
    if (name.includes('vacation')) return <Sun size={20} />;
    if (name.includes('casual')) return <Coffee size={20} />;
    if (name.includes('personal')) return <Briefcase size={20} />;
    if (name.includes('maternity') || name.includes('paternity')) return <Baby size={20} />;
    if (name.includes('compensatory')) return <Zap size={20} />;
    if (name.includes('earned')) return <Gift size={20} />;
    return <Calendar size={20} />;
  };

  const calculateDays = (startDate, endDate, isHalfDay) => {
    if (!startDate || !endDate) return 0;
    const start = new Date(startDate);
    const end = new Date(endDate);
    // Calculate inclusive calendar days (not just working days)
    const diffTime = end.getTime() - start.getTime();
    const days = Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1; // +1 for inclusive
    if (days < 1) return 0;
    return isHalfDay && days === 1 ? 0.5 : days;
  };

  const handleApplyLeave = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);

    try {
      // Validate dates are selected
      if (!leaveForm.start_date || !leaveForm.end_date) {
        setFormError('Please select both start and end dates');
        setSubmitting(false);
        return;
      }

      // Validate end date is not before start date
      const startDate = new Date(leaveForm.start_date);
      const endDate = new Date(leaveForm.end_date);
      if (endDate < startDate) {
        setFormError('End date cannot be before start date');
        setSubmitting(false);
        return;
      }

      const days = calculateDays(leaveForm.start_date, leaveForm.end_date, leaveForm.half_day);
      
      if (days <= 0) {
        setFormError('Please select valid dates');
        setSubmitting(false);
        return;
      }

      // Check max consecutive days client-side for quick feedback
      const selectedLeaveType = eligibleLeaveTypes.find(lt => lt.id === parseInt(leaveForm.leave_type_id));
      if (selectedLeaveType?.max_consecutive_days > 0 && days > selectedLeaveType.max_consecutive_days) {
        setFormError(`${selectedLeaveType.name} is limited to ${selectedLeaveType.max_consecutive_days} consecutive day(s) per request. You selected ${days} day(s).`);
        setSubmitting(false);
        return;
      }

      // Check attachment required
      if (selectedLeaveType?.requires_attachment && !leaveAttachment) {
        setFormError(`${selectedLeaveType.name} requires a supporting document. Please upload a PDF, JPG or PNG file.`);
        setSubmitting(false);
        return;
      }

      let response;
      if (leaveAttachment) {
        const formData = new FormData();
        formData.append('employee_id', parseInt(leaveForm.employee_id));
        formData.append('leave_type_id', parseInt(leaveForm.leave_type_id));
        formData.append('start_date', leaveForm.start_date);
        formData.append('end_date', leaveForm.end_date);
        formData.append('reason', leaveForm.reason);
        formData.append('half_day', leaveForm.half_day);
        formData.append('half_day_type', leaveForm.half_day_type || 'first_half');
        formData.append('attachment', leaveAttachment);
        response = await fetch('http://localhost:5000/api/leave-requests', {
          method: 'POST',
          body: formData
        });
      } else {
        response = await fetch('http://localhost:5000/api/leave-requests', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...leaveForm,
            employee_id: parseInt(leaveForm.employee_id),
            leave_type_id: parseInt(leaveForm.leave_type_id)
          })
        });
      }

      const data = await response.json();

      if (!response.ok) {
        setFormError(data.error || 'Failed to submit leave request');
        setSubmitting(false);
        return;
      }

      setShowApplyModal(false);
      setLeaveForm({
        employee_id: currentUserId,
        leave_type_id: '',
        start_date: '',
        end_date: '',
        reason: '',
        half_day: false,
        half_day_type: 'first_half'
      });
      setLeaveAttachment(null);
      fetchData();
    } catch (error) {
      setFormError('Network error. Please try again.');
    }
    setSubmitting(false);
  };

  const handleApproveReject = async (requestId, status, employeeId) => {
    try {
      const response = await fetch(`http://localhost:5000/api/leave-requests/${requestId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          status,
          approved_by: currentUserId
        })
      });

      if (response.ok) {
        fetchData();
      }
    } catch (error) {
      console.error('Error updating leave request:', error);
    }
  };

  // Filter requests based on user role and hierarchy
  const getVisibleRequests = () => {
    let requests = leaveRequests;
    
    // Admin sees all requests
    if (isAdmin()) {
      // No filtering needed
    }
    // Manager sees their own + subordinates' requests
    else if (isManager()) {
      requests = requests.filter(r => 
        r.employee_id === currentUserId || subordinateIds.includes(r.employee_id)
      );
    }
    // Regular employees only see their own requests
    else {
      requests = requests.filter(r => r.employee_id === currentUserId);
    }
    
    // Apply status filter
    if (filterStatus !== 'all') {
      requests = requests.filter(r => r.status === filterStatus);
    }
    
    return requests;
  };

  // Check if current user can approve/reject a leave request
  const canApproveRequest = (request) => {
    // Can't approve your own request
    if (request.employee_id === currentUserId) return false;
    // Must be pending
    if (request.status !== 'pending') return false;
    // Admin can approve all
    if (isAdmin()) return true;
    // Manager can only approve their subordinates' requests
    return subordinateIds.includes(request.employee_id);
  };

  const filteredRequests = getVisibleRequests();

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(amount);
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  // Calculate return date (day after leave ends)
  const getReturnDate = (endDateStr) => {
    const endDate = new Date(endDateStr);
    endDate.setDate(endDate.getDate() + 1);
    return endDate.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  if (loading) {
    return <div className="leave-management-page loading">Loading leave data...</div>;
  }

  const encashableTypes = leaveTypes.filter(lt => lt.can_encash);

  return (
    <div className="leave-management-page">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1>Leave Management</h1>
          <p>Monitor leave balances, encashment values, and manage requests in real-time</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={handleRefresh} disabled={refreshing}>
            <RefreshCw size={18} className={refreshing ? 'spinning' : ''} />
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
          <button className="btn btn-primary" onClick={() => setShowApplyModal(true)}>
            <Plus size={18} />
            Apply Leave
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="leave-stats-grid">
        <div className="leave-stat-card highlight">
          <div className="stat-icon-wrap green">
            <DollarSign size={24} />
          </div>
          <div className="stat-content">
            <span className="stat-label">Total Encashable Value</span>
            <span className="stat-value">{leaveSummary ? formatCurrency(leaveSummary.total_encashable_value) : '₹0'}</span>
            <span className="stat-sub">{leaveSummary?.total_encashable_days || 0} days across all employees</span>
          </div>
        </div>
        
        <div className="leave-stat-card">
          <div className="stat-icon-wrap blue">
            <Clock size={24} />
          </div>
          <div className="stat-content">
            <span className="stat-label">Pending Requests</span>
            <span className="stat-value">{leaveSummary?.pending_requests_count || 0}</span>
            <span className="stat-sub">Awaiting approval</span>
          </div>
        </div>
        
        <div className="leave-stat-card">
          <div className="stat-icon-wrap orange">
            <Users size={24} />
          </div>
          <div className="stat-content">
            <span className="stat-label">On Leave Today</span>
            <span className="stat-value">{leaveSummary?.on_leave_today?.length || 0}</span>
            <span className="stat-sub">
              {leaveSummary?.on_leave_today?.length > 0 
                ? leaveSummary.on_leave_today.map(e => e.employee_name).join(', ').substring(0, 30) + '...'
                : 'Everyone present'}
            </span>
          </div>
        </div>
        
        <div className="leave-stat-card">
          <div className="stat-icon-wrap purple">
            <CalendarDays size={24} />
          </div>
          <div className="stat-content">
            <span className="stat-label">Upcoming (7 days)</span>
            <span className="stat-value">{leaveSummary?.upcoming_leaves?.length || 0}</span>
            <span className="stat-sub">Approved leaves</span>
          </div>
        </div>
      </div>

      {/* Leave Types with Cash Values */}
      <div className="card leave-types-overview">
        <div className="card-header">
          <div>
            <h2>Leave Types & Encashment</h2>
            <p>Real-time tracking of leave usage and cash values</p>
          </div>
          <div className="encash-badge">
            <DollarSign size={14} />
            {encashableTypes.filter(et => eligibleLeaveTypes.some(elt => elt.id === et.id)).length} types encashable
          </div>
        </div>
        
        <div className="leave-types-grid">
          {leaveSummary?.leave_usage_by_type?.filter(type => 
            eligibleLeaveTypes.some(elt => elt.id === type.id)
          ).map((type) => (
            <div key={type.id} className={`leave-type-card ${type.color}`}>
              <div className="leave-type-header">
                <div className="leave-type-icon">
                  {getLeaveIcon(type.name)}
                </div>
                <div className="leave-type-info">
                  <h4>{type.name}</h4>
                  <span className="days-allocation">{type.days_per_year} days/year</span>
                </div>
                {type.can_encash && (
                  <div className="encash-indicator">
                    <DollarSign size={12} />
                    Encashable
                  </div>
                )}
              </div>
              
              <div className="leave-type-stats">
                <div className="stat-row">
                  <span>Available</span>
                  <strong>{type.available_days} days</strong>
                </div>
                <div className="stat-row">
                  <span>Used</span>
                  <span>{type.used_days} days</span>
                </div>
                <div className="stat-row">
                  <span>Pending</span>
                  <span className="pending">{type.pending_days} days</span>
                </div>
                {type.can_encash && (
                  <div className="stat-row cash-value">
                    <span>Cash Value</span>
                    <strong className="text-green">{formatCurrency(type.encashable_value)}</strong>
                  </div>
                )}
              </div>
              
              {type.can_encash && (
                <div className="encash-details">
                  <Info size={12} />
                  <span>Rate: {formatCurrency(type.encash_rate)}/day • Max: {type.max_encash_days} days</span>
                </div>
              )}
              
              <div className="usage-bar">
                <div 
                  className="usage-fill" 
                  style={{ width: `${Math.min(100, (type.used_days / type.total_allocated) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="leave-tabs">
        <button 
          className={`tab-btn ${activeTab === 'requests' ? 'active' : ''}`}
          onClick={() => setActiveTab('requests')}
        >
          <FileText size={16} />
          Leave Requests
          {leaveSummary?.pending_requests_count > 0 && (
            <span className="tab-badge">{leaveSummary.pending_requests_count}</span>
          )}
        </button>
        <button 
          className={`tab-btn ${activeTab === 'my-balance' ? 'active' : ''}`}
          onClick={() => setActiveTab('my-balance')}
        >
          <Calendar size={16} />
          My Leave Balance
        </button>
        <button 
          className={`tab-btn ${activeTab === 'calendar' ? 'active' : ''}`}
          onClick={() => setActiveTab('calendar')}
        >
          <CalendarDays size={16} />
          Leave Calendar
        </button>
      </div>

      {/* Leave Requests Tab */}
      {activeTab === 'requests' && (
        <div className="card leave-requests-card">
          <div className="card-header">
            <div>
              <h2>Leave Requests</h2>
              <p>Manage and approve leave requests from all employees</p>
            </div>
            <div className="filter-group">
              <select 
                value={filterStatus} 
                onChange={(e) => setFilterStatus(e.target.value)}
                className="filter-select"
              >
                <option value="all">All Status</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>

          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Leave Type</th>
                  <th>Period</th>
                  <th>Days</th>
                  <th>Reason</th>
                  <th>Applied On</th>
                  <th>Attachment</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="no-data">No leave requests found</td>
                  </tr>
                ) : (
                  filteredRequests.map((request) => (
                    <tr key={request.id}>
                      <td className="employee-name">
                        <div className="employee-cell">
                          <div className="emp-avatar">
                            {request.employee_name?.split(' ').map(n => n[0]).join('')}
                          </div>
                          {request.employee_name}
                          {request.employee_id === currentUserId && (
                            <span className="self-badge">You</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className={`leave-type-badge ${leaveTypes.find(lt => lt.id === request.leave_type_id)?.color || 'blue'}`}>
                          {request.leave_type_name}
                        </span>
                      </td>
                      <td className="period-cell">
                        <span>{formatDate(request.start_date)}</span>
                        {request.start_date !== request.end_date && (
                          <>
                            <span className="to">to</span>
                            <span>{formatDate(request.end_date)}</span>
                          </>
                        )}
                        {request.half_day && (
                          <span className="half-day-badge">Half Day</span>
                        )}
                      </td>
                      <td className="days-cell">{request.days}</td>
                      <td className="reason-cell" title={request.reason}>
                        {request.reason?.substring(0, 40)}{request.reason?.length > 40 ? '...' : ''}
                      </td>
                      <td>{formatDate(request.applied_date)}</td>
                      <td>
                        {request.attachment_url ? (
                          <a
                            href={`http://localhost:5000${request.attachment_url}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{color:'#3b82f6',textDecoration:'underline',fontSize:'12px'}}
                          >
                            📎 View
                          </a>
                        ) : (
                          <span style={{color:'#94a3b8',fontSize:'12px'}}>—</span>
                        )}
                      </td>
                      <td>
                        <span className={`status-badge ${request.status}`}>
                          {request.status === 'pending' && <Clock size={12} />}
                          {request.status === 'approved' && <Check size={12} />}
                          {request.status === 'rejected' && <X size={12} />}
                          {request.status}
                        </span>
                      </td>
                      <td>
                        <div className="actions">
                          {canApproveRequest(request) && (
                            <>
                              <button 
                                className="action-btn approve"
                                onClick={() => handleApproveReject(request.id, 'approved', request.employee_id)}
                                title="Approve"
                              >
                                <Check size={16} />
                              </button>
                              <button 
                                className="action-btn reject"
                                onClick={() => handleApproveReject(request.id, 'rejected', request.employee_id)}
                                title="Reject"
                              >
                                <X size={16} />
                              </button>
                            </>
                          )}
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

      {/* My Balance Tab */}
      {activeTab === 'my-balance' && (
        <div className="card my-balance-card">
          <div className="card-header">
            <div>
              <h2>My Leave Balance</h2>
              <p>Your personal leave balances for the current year</p>
            </div>
          </div>
          
          <div className="my-balance-grid">
            {myBalances.map((balance) => {
              const lt = leaveTypes.find(t => t.id === balance.leave_type_id);
              return (
                <div key={balance.id} className={`balance-card ${balance.color || lt?.color || 'blue'}`}>
                  <div className="balance-header">
                    {getLeaveIcon(balance.leave_type_name || '')}
                    <h4>{balance.leave_type_name}</h4>
                  </div>
                  <div className="balance-value">{balance.balance}</div>
                  <span className="balance-label">days available</span>
                  {lt?.can_encash && (
                    <div className="balance-cash">
                      <DollarSign size={12} />
                      {formatCurrency(balance.balance * lt.encash_rate)} encashable
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Calendar Tab */}
      {activeTab === 'calendar' && (
        <div className="card calendar-card">
          <div className="card-header">
            <div>
              <h2>Leave Calendar</h2>
              <p>Overview of all approved and upcoming leaves</p>
            </div>
          </div>
          
          <div className="leave-calendar-view">
            <div className="calendar-section">
              <h3>
                <Users size={18} />
                On Leave Today ({leaveSummary?.on_leave_today?.length || 0})
              </h3>
              {leaveSummary?.on_leave_today?.length > 0 ? (
                <div className="calendar-list">
                  {leaveSummary.on_leave_today.map((leave, idx) => (
                    <div key={idx} className="calendar-item today">
                      <div className="calendar-avatar">
                        {(leave.employee_name || '??').split(' ').map(n => n[0]).join('')}
                      </div>
                      <div className="calendar-info">
                        <strong>{leave.employee_name}</strong>
                        <span>{leave.leave_type} • Returns {getReturnDate(leave.end_date)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="no-leaves">
                  <Check size={24} />
                  <p>All employees are present today</p>
                </div>
              )}
            </div>
            
            <div className="calendar-section">
              <h3>
                <CalendarDays size={18} />
                Upcoming Leaves (Next 7 Days)
              </h3>
              {leaveSummary?.upcoming_leaves?.length > 0 ? (
                <div className="calendar-list">
                  {leaveSummary.upcoming_leaves.map((leave, idx) => (
                    <div key={idx} className="calendar-item upcoming">
                      <div className="calendar-avatar">
                        {(leave.employee_name || '??').split(' ').map(n => n[0]).join('')}
                      </div>
                      <div className="calendar-info">
                        <strong>{leave.employee_name}</strong>
                        <span>{leave.leave_type} • {formatDate(leave.start_date)} to {formatDate(leave.end_date)} ({leave.days} days)</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="no-leaves">
                  <Calendar size={24} />
                  <p>No upcoming leaves in the next 7 days</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Apply Leave Modal */}
      {showApplyModal && (
        <div className="modal-overlay" onClick={() => setShowApplyModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Apply for Leave</h2>
              <button className="modal-close" onClick={() => setShowApplyModal(false)}>
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleApplyLeave}>
              {formError && (
                <div className="form-error">
                  <AlertCircle size={16} />
                  {formError}
                </div>
              )}
              
              <div className="form-group">
                <label>Applying as</label>
                <div className="applying-as-user">
                  <div className="user-avatar">
                    {employees.find(e => e.id === currentUserId)?.first_name?.charAt(0) || 'R'}
                    {employees.find(e => e.id === currentUserId)?.last_name?.charAt(0) || 'K'}
                  </div>
                  <div className="user-info">
                    <strong>
                      {employees.find(e => e.id === currentUserId)?.first_name || 'Rajesh'}{' '}
                      {employees.find(e => e.id === currentUserId)?.last_name || 'Kumar'}
                    </strong>
                    <span>{employees.find(e => e.id === currentUserId)?.role || 'CEO'}</span>
                  </div>
                </div>
              </div>
              
              <div className="form-group">
                <label>Leave Type *</label>
                <select
                  value={leaveForm.leave_type_id}
                  onChange={(e) => setLeaveForm({...leaveForm, leave_type_id: e.target.value})}
                  required
                >
                  <option value="">Select leave type</option>
                  {eligibleLeaveTypes.map(lt => (
                    <option key={lt.id} value={lt.id}>
                      {lt.name} ({lt.days_per_year} days/year)
                      {lt.can_encash ? ' 💰' : ''}
                    </option>
                  ))}
                </select>
                {leaveForm.leave_type_id && (
                  <div className="leave-type-hint">
                    {(() => {
                      const lt = leaveTypes.find(t => t.id === parseInt(leaveForm.leave_type_id));
                      if (!lt) return null;
                      return (
                        <>
                          <Info size={12} />
                          <span>
                            {lt.description}
                            {lt.can_encash && ` • Encashable at ${formatCurrency(lt.encash_rate)}/day`}
                            {lt.requires_certificate && ` • Medical certificate required for ${lt.certificate_days}+ days`}
                            {lt.max_consecutive_days > 0 && ` • Max ${lt.max_consecutive_days} consecutive day(s) per request`}
                            {lt.requires_attachment && ` • Document upload required (PDF/JPG/PNG)`}
                          </span>
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>
              
              <div className="form-row">
                <div className="form-group">
                  <label>Start Date *</label>
                  <input
                    type="date"
                    value={leaveForm.start_date}
                    onChange={(e) => {
                      setLeaveForm({
                        ...leaveForm, 
                        start_date: e.target.value,
                        end_date: leaveForm.end_date < e.target.value ? e.target.value : leaveForm.end_date
                      });
                    }}
                    min={new Date().toISOString().split('T')[0]}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>End Date *</label>
                  <input
                    type="date"
                    value={leaveForm.end_date}
                    onChange={(e) => setLeaveForm({...leaveForm, end_date: e.target.value})}
                    min={leaveForm.start_date || new Date().toISOString().split('T')[0]}
                    required
                  />
                </div>
              </div>
              
              {leaveForm.start_date && leaveForm.end_date && leaveForm.start_date === leaveForm.end_date && (
                <div className="form-group half-day-option">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={leaveForm.half_day}
                      onChange={(e) => setLeaveForm({...leaveForm, half_day: e.target.checked})}
                    />
                    <span>Half Day Leave</span>
                  </label>
                  {leaveForm.half_day && (
                    <div className="half-day-select">
                      <label>
                        <input
                          type="radio"
                          name="half_day_type"
                          value="first_half"
                          checked={leaveForm.half_day_type === 'first_half'}
                          onChange={(e) => setLeaveForm({...leaveForm, half_day_type: e.target.value})}
                        />
                        First Half (Morning)
                      </label>
                      <label>
                        <input
                          type="radio"
                          name="half_day_type"
                          value="second_half"
                          checked={leaveForm.half_day_type === 'second_half'}
                          onChange={(e) => setLeaveForm({...leaveForm, half_day_type: e.target.value})}
                        />
                        Second Half (Afternoon)
                      </label>
                    </div>
                  )}
                </div>
              )}
              
              {leaveForm.start_date && leaveForm.end_date && (
                <div className="days-preview">
                  <Calendar size={16} />
                  <span>
                    <strong>{calculateDays(leaveForm.start_date, leaveForm.end_date, leaveForm.half_day)}</strong> day(s)
                    {leaveForm.half_day && ' (Half day)'}
                  </span>
                </div>
              )}
              
              <div className="form-group">
                <label>Reason *</label>
                <textarea
                  value={leaveForm.reason}
                  onChange={(e) => setLeaveForm({...leaveForm, reason: e.target.value})}
                  placeholder="Please provide a reason for your leave request..."
                  rows={3}
                  required
                />
              </div>

              {/* Attachment upload - shown when required OR always optional */}
              {leaveForm.leave_type_id && (() => {
                const lt = eligibleLeaveTypes.find(t => t.id === parseInt(leaveForm.leave_type_id));
                if (!lt) return null;
                const isRequired = lt.requires_attachment;
                return (
                  <div className="form-group">
                    <label>
                      Supporting Document {isRequired ? <span style={{color:'#ef4444'}}>*</span> : <span style={{color:'#64748b'}}>(optional)</span>}
                    </label>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(e) => setLeaveAttachment(e.target.files[0] || null)}
                      required={isRequired}
                      style={{padding:'6px 0'}}
                    />
                    <small style={{color:'#64748b',marginTop:'4px',display:'block'}}>
                      Accepted: PDF, JPG, JPEG, PNG (max 5 MB)
                      {isRequired && ' — This leave type requires a document to be uploaded.'}
                    </small>
                    {leaveAttachment && (
                      <small style={{color:'#16a34a',marginTop:'4px',display:'block'}}>
                        ✓ Selected: {leaveAttachment.name}
                      </small>
                    )}
                  </div>
                );
              })()}

              <div className="btn-group-right" style={{display:'flex',gap:'12px',justifyContent:'flex-end',marginTop:'16px'}}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowApplyModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default LeaveManagement;
