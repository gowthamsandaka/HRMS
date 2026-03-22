import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Users, 
  Clock, 
  DollarSign, 
  FileCheck,
  TrendingUp,
  TrendingDown,
  Calendar,
  Gift,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  X,
  Plus,
  Trash2,
  Check,
  XCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import './Dashboard.css';

const getEventIcon = (type) => {
  switch (type) {
    case 'meeting': return Calendar;
    case 'birthday': return Gift;
    case 'payroll': return CreditCard;
    case 'holiday': return Gift;
    default: return Calendar;
  }
};

const getEventIconBg = (type) => {
  switch (type) {
    case 'meeting': return 'blue';
    case 'birthday': return 'yellow';
    case 'payroll': return 'green';
    case 'holiday': return 'purple';
    default: return 'blue';
  }
};

const Dashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [stats, setStats] = useState([]);
  const [recentActivities, setRecentActivities] = useState([]);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [allActivities, setAllActivities] = useState([]);
  const [allEvents, setAllEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showActivitiesModal, setShowActivitiesModal] = useState(false);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [showAddEventModal, setShowAddEventModal] = useState(false);
  const [showAttendanceModal, setShowAttendanceModal] = useState(false);
  const [showApprovalsModal, setShowApprovalsModal] = useState(false);
  const [attendanceData, setAttendanceData] = useState(null);
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [newEvent, setNewEvent] = useState({
    title: '',
    date: '',
    time: '',
    type: 'meeting',
    description: ''
  });

  // Fetch dashboard data
  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        const userParams = user ? { user_id: user.employee_id, role_id: user.role_id } : {};
        const [statsData, activitiesData, eventsData] = await Promise.all([
          api.getDashboardStats(userParams),
          api.getDashboardActivities(4),
          api.getDashboardEvents(5)
        ]);

        // Transform stats data for display
        const formattedStats = [
          {
            key: 'employees',
            title: 'Total Employees',
            value: statsData.totalEmployees.toString(),
            change: '+2% from last month',
            changeType: 'positive',
            icon: Users,
            iconColor: 'blue',
            clickable: true
          },
          {
            key: 'attendance',
            title: 'Present Today',
            value: statsData.presentToday.toString(),
            subtitle: `${statsData.onLeave} employees on leave`,
            progress: statsData.attendancePercentage,
            icon: Clock,
            iconColor: 'green',
            clickable: true
          },
          {
            key: 'payroll',
            title: 'Monthly Payroll',
            value: `₹${statsData.monthlyPayroll.toLocaleString()}`,
            change: '-1.2% from last month',
            changeType: 'negative',
            icon: DollarSign,
            iconColor: 'yellow',
            clickable: true
          },
          {
            key: 'approvals',
            title: 'Pending Approvals',
            value: statsData.pendingApprovals.toString(),
            subtitle: 'require attention',
            icon: FileCheck,
            iconColor: 'purple',
            clickable: true
          }
        ];

        setStats(formattedStats);
        setRecentActivities(activitiesData.map(a => ({
          id: a.id,
          text: a.description,
          time: a.timeAgo,
          status: a.status,
          statusText: a.status
        })));
        setUpcomingEvents(eventsData.map(e => ({
          ...e,
          icon: getEventIcon(e.type),
          iconBg: getEventIconBg(e.type)
        })));
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [user]);

  // Handle stat card click
  const handleStatClick = async (key) => {
    switch (key) {
      case 'employees':
        navigate('/employees');
        break;
      case 'attendance':
        try {
          const data = await api.getAttendanceSummary();
          setAttendanceData(data);
          setShowAttendanceModal(true);
        } catch (error) {
          console.error('Error fetching attendance:', error);
        }
        break;
      case 'payroll':
        navigate('/payroll');
        break;
      case 'approvals':
        try {
          const userParams = user ? { user_id: user.employee_id, role_id: user.role_id } : {};
          const approvals = await api.getPendingApprovals(userParams);
          setPendingApprovals(approvals);
          setShowApprovalsModal(true);
        } catch (error) {
          console.error('Error fetching approvals:', error);
        }
        break;
      default:
        break;
    }
  };

  // Handle leave approval/rejection
  const handleLeaveAction = async (id, status) => {
    try {
      await api.updateLeaveRequest(id, status);
      const userParams = user ? { user_id: user.employee_id, role_id: user.role_id } : {};
      const approvals = await api.getPendingApprovals(userParams);
      setPendingApprovals(approvals);
      // Refresh stats
      const statsData = await api.getDashboardStats(userParams);
      setStats(prev => prev.map(s => 
        s.key === 'approvals' ? { ...s, value: statsData.pendingApprovals.toString() } : s
      ));
    } catch (error) {
      console.error('Error updating leave request:', error);
    }
  };

  // Fetch all activities when modal opens
  const handleViewAllActivities = async () => {
    try {
      const activities = await api.getAllActivities();
      setAllActivities(activities.map(a => ({
        id: a.id,
        text: a.description,
        time: a.timeAgo,
        status: a.status,
        statusText: a.status
      })));
      setShowActivitiesModal(true);
    } catch (error) {
      console.error('Error fetching all activities:', error);
    }
  };

  // Fetch all events for calendar
  const handleViewCalendar = async () => {
    try {
      const month = currentMonth.getMonth() + 1;
      const year = currentMonth.getFullYear();
      const events = await api.getAllEvents(month, year);
      setAllEvents(events);
      setShowCalendarModal(true);
    } catch (error) {
      console.error('Error fetching events:', error);
    }
  };

  // Navigate months in calendar
  const navigateMonth = async (direction) => {
    const newMonth = new Date(currentMonth);
    newMonth.setMonth(newMonth.getMonth() + direction);
    setCurrentMonth(newMonth);
    
    try {
      const month = newMonth.getMonth() + 1;
      const year = newMonth.getFullYear();
      const events = await api.getAllEvents(month, year);
      setAllEvents(events);
    } catch (error) {
      console.error('Error fetching events:', error);
    }
  };

  // Add new event
  const handleAddEvent = async (e) => {
    e.preventDefault();
    try {
      await api.createEvent({
        ...newEvent,
        date: newEvent.date,
        time: newEvent.time || '09:00'
      });
      
      // Refresh events
      const month = currentMonth.getMonth() + 1;
      const year = currentMonth.getFullYear();
      const events = await api.getAllEvents(month, year);
      setAllEvents(events);
      
      // Also refresh dashboard events
      const dashEvents = await api.getDashboardEvents(5);
      setUpcomingEvents(dashEvents.map(ev => ({
        ...ev,
        icon: getEventIcon(ev.type),
        iconBg: getEventIconBg(ev.type)
      })));
      
      setShowAddEventModal(false);
      setNewEvent({ title: '', date: '', time: '', type: 'meeting', description: '' });
    } catch (error) {
      console.error('Error adding event:', error);
    }
  };

  // Delete event
  const handleDeleteEvent = async (eventId) => {
    try {
      await api.deleteEvent(eventId);
      
      // Refresh events
      const month = currentMonth.getMonth() + 1;
      const year = currentMonth.getFullYear();
      const events = await api.getAllEvents(month, year);
      setAllEvents(events);
      
      // Also refresh dashboard events
      const dashEvents = await api.getDashboardEvents(5);
      setUpcomingEvents(dashEvents.map(ev => ({
        ...ev,
        icon: getEventIcon(ev.type),
        iconBg: getEventIconBg(ev.type)
      })));
    } catch (error) {
      console.error('Error deleting event:', error);
    }
  };

  // Generate calendar days
  const generateCalendarDays = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days = [];

    // Empty cells for days before first day
    for (let i = 0; i < firstDay; i++) {
      days.push({ day: null, events: [] });
    }

    // Days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const dayEvents = allEvents.filter(e => e.date === dateStr);
      days.push({ day, events: dayEvents, date: dateStr });
    }

    return days;
  };

  if (loading) {
    return (
      <div className="dashboard loading">
        <div className="loading-spinner">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="dashboard">
      {/* Welcome Banner */}
      <div className="welcome-banner">
        <div className="welcome-content">
          <h1>Good Morning, {user?.employee_name?.split(' ')[0] || 'User'}!</h1>
          <p>Here's what's happening at Dream Bot today</p>
        </div>
        <div className="welcome-nav">
          <button className="nav-btn" onClick={() => window.location.reload()}>
            <ChevronLeft size={20} />
          </button>
          <button className="nav-btn" onClick={() => window.location.reload()}>
            <ChevronRight size={20} />
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="stats-grid">
        {stats.map((stat, index) => (
          <div 
            className={`stat-card ${stat.clickable ? 'clickable' : ''}`} 
            key={index}
            onClick={() => stat.clickable && handleStatClick(stat.key)}
          >
            <div className="stat-info">
              <h3>{stat.title}</h3>
              <div className="stat-value">{stat.value}</div>
              {stat.change && (
                <div className={`stat-change ${stat.changeType}`}>
                  {stat.changeType === 'positive' ? (
                    <TrendingUp size={14} />
                  ) : (
                    <TrendingDown size={14} />
                  )}
                  {stat.change}
                </div>
              )}
              {stat.subtitle && (
                <div className="stat-subtitle">{stat.subtitle}</div>
              )}
              {stat.progress && (
                <div className="progress-bar">
                  <div className="progress" style={{ width: `${stat.progress}%` }}></div>
                </div>
              )}
            </div>
            <div className={`stat-icon ${stat.iconColor}`}>
              <stat.icon size={22} />
            </div>
          </div>
        ))}
      </div>

      {/* Main Content */}
      <div className="dashboard-content">
        {/* Recent Activities */}
        <div className="card activities-card">
          <div className="card-header">
            <div>
              <h2>Recent Activities</h2>
              <p>Latest updates across the organization</p>
            </div>
          </div>
          <div className="activities-list">
            {recentActivities.map((activity) => (
              <div className="activity-item" key={activity.id}>
                <div className="activity-dot"></div>
                <div className="activity-content">
                  <p className="activity-text">{activity.text}</p>
                  <span className="activity-time">{activity.time}</span>
                </div>
                <span className={`badge badge-${activity.status}`}>
                  {activity.statusText}
                </span>
              </div>
            ))}
          </div>
          <button className="view-all-btn" onClick={handleViewAllActivities}>
            View All Activities
          </button>
        </div>

        {/* Upcoming Events */}
        <div className="card events-card">
          <div className="card-header">
            <div>
              <h2>Upcoming Events</h2>
              <p>Don't miss these important dates</p>
            </div>
            <div className="events-nav">
              <button className="nav-btn small" onClick={() => setShowAddEventModal(true)}>
                <Plus size={16} />
              </button>
            </div>
          </div>
          <div className="events-list">
            {upcomingEvents.map((event) => (
              <div className="event-item" key={event.id}>
                <div className={`event-icon ${event.iconBg}`}>
                  <event.icon size={18} />
                </div>
                <div className="event-content">
                  <h4>{event.title}</h4>
                  <span>{event.date} at {event.time}</span>
                </div>
              </div>
            ))}
          </div>
          <button className="view-calendar-btn" onClick={handleViewCalendar}>
            View Calendar
          </button>
        </div>
      </div>

      {/* All Activities Modal */}
      {showActivitiesModal && (
        <div className="modal-overlay" onClick={() => setShowActivitiesModal(false)}>
          <div className="modal modal-large" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>All Activities</h2>
              <button className="close-btn" onClick={() => setShowActivitiesModal(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <div className="activities-list">
                {allActivities.map((activity) => (
                  <div className="activity-item" key={activity.id}>
                    <div className="activity-dot"></div>
                    <div className="activity-content">
                      <p className="activity-text">{activity.text}</p>
                      <span className="activity-time">{activity.time}</span>
                    </div>
                    <span className={`badge badge-${activity.status}`}>
                      {activity.statusText}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Calendar Modal */}
      {showCalendarModal && (
        <div className="modal-overlay" onClick={() => setShowCalendarModal(false)}>
          <div className="modal modal-calendar" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Events Calendar</h2>
              <button className="close-btn" onClick={() => setShowCalendarModal(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <div className="calendar-nav">
                <button onClick={() => navigateMonth(-1)}>
                  <ChevronLeft size={20} />
                </button>
                <h3>
                  {currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                </h3>
                <button onClick={() => navigateMonth(1)}>
                  <ChevronRight size={20} />
                </button>
              </div>
              <div className="calendar-grid">
                <div className="calendar-header">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                    <div key={day} className="calendar-day-header">{day}</div>
                  ))}
                </div>
                <div className="calendar-days">
                  {generateCalendarDays().map((dayObj, index) => (
                    <div key={index} className={`calendar-day ${dayObj.day ? '' : 'empty'} ${dayObj.events?.length ? 'has-events' : ''}`}>
                      {dayObj.day && (
                        <>
                          <span className="day-number">{dayObj.day}</span>
                          {dayObj.events.map(event => (
                            <div key={event.id} className={`calendar-event ${event.type}`}>
                              <span>{event.title}</span>
                              <button 
                                className="delete-event-btn"
                                onClick={() => handleDeleteEvent(event.id)}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <button className="add-event-btn" onClick={() => setShowAddEventModal(true)}>
                <Plus size={16} /> Add Event
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Event Modal */}
      {showAddEventModal && (
        <div className="modal-overlay" onClick={() => setShowAddEventModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Add New Event</h2>
              <button className="close-btn" onClick={() => setShowAddEventModal(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleAddEvent} className="modal-body">
              <div className="form-group">
                <label>Event Title</label>
                <input
                  type="text"
                  value={newEvent.title}
                  onChange={e => setNewEvent({ ...newEvent, title: e.target.value })}
                  placeholder="Enter event title"
                  required
                />
              </div>
              <div className="form-group">
                <label>Date</label>
                <input
                  type="date"
                  value={newEvent.date}
                  onChange={e => setNewEvent({ ...newEvent, date: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Time</label>
                <input
                  type="time"
                  value={newEvent.time}
                  onChange={e => setNewEvent({ ...newEvent, time: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Event Type</label>
                <select
                  value={newEvent.type}
                  onChange={e => setNewEvent({ ...newEvent, type: e.target.value })}
                >
                  <option value="meeting">Meeting</option>
                  <option value="birthday">Birthday</option>
                  <option value="payroll">Payroll</option>
                  <option value="holiday">Holiday</option>
                </select>
              </div>
              <div className="form-group">
                <label>Description (Optional)</label>
                <textarea
                  value={newEvent.description}
                  onChange={e => setNewEvent({ ...newEvent, description: e.target.value })}
                  placeholder="Enter event description"
                  rows={3}
                />
              </div>
              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowAddEventModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Add Event
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Attendance Modal */}
      {showAttendanceModal && attendanceData && (
        <div className="modal-overlay" onClick={() => setShowAttendanceModal(false)}>
          <div className="modal modal-large" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Today's Attendance</h2>
              <button className="close-btn" onClick={() => setShowAttendanceModal(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <div className="attendance-summary">
                <div className="attendance-stat present">
                  <span className="count">{attendanceData.present}</span>
                  <span className="label">Present</span>
                </div>
                <div className="attendance-stat absent">
                  <span className="count">{attendanceData.absent}</span>
                  <span className="label">Absent</span>
                </div>
                <div className="attendance-stat leave">
                  <span className="count">{attendanceData.on_leave}</span>
                  <span className="label">On Leave</span>
                </div>
              </div>
              <div className="attendance-list">
                {attendanceData.employees.map(emp => (
                  <div key={emp.employee_id} className={`attendance-item ${emp.status}`}>
                    <div className={`employee-avatar ${emp.avatar_color}`}>
                      {emp.employee_name.split(' ').map(n => n[0]).join('')}
                    </div>
                    <div className="employee-info">
                      <span className="employee-name">{emp.employee_name}</span>
                      <span className="employee-dept">{emp.department}</span>
                    </div>
                    <div className="check-times">
                      {emp.check_in && <span>In: {emp.check_in}</span>}
                      {emp.check_out && <span>Out: {emp.check_out}</span>}
                    </div>
                    <span className={`status-badge ${emp.status}`}>{emp.status}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pending Approvals Modal */}
      {showApprovalsModal && (
        <div className="modal-overlay" onClick={() => setShowApprovalsModal(false)}>
          <div className="modal modal-large" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Pending Leave Approvals</h2>
              <button className="close-btn" onClick={() => setShowApprovalsModal(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              {pendingApprovals.length === 0 ? (
                <div className="no-approvals">No pending approvals</div>
              ) : (
                <div className="approvals-list">
                  {pendingApprovals.map(approval => (
                    <div key={approval.id} className="approval-item">
                      <div className={`employee-avatar ${approval.avatar_color}`}>
                        {approval.employee_name.split(' ').map(n => n[0]).join('')}
                      </div>
                      <div className="approval-info">
                        <span className="employee-name">{approval.employee_name}</span>
                        <span className="leave-type">{approval.leave_type_name}</span>
                        <span className="leave-dates">
                          {approval.start_date} to {approval.end_date} ({approval.days} days)
                        </span>
                        <span className="leave-reason">{approval.reason}</span>
                      </div>
                      <div className="approval-actions">
                        <button 
                          className="btn-approve"
                          onClick={() => handleLeaveAction(approval.id, 'approved')}
                        >
                          <Check size={16} /> Approve
                        </button>
                        <button 
                          className="btn-reject"
                          onClick={() => handleLeaveAction(approval.id, 'rejected')}
                        >
                          <XCircle size={16} /> Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
