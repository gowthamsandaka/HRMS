require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const store = require('./dataStore');

// ==================== FILE UPLOAD SETUP ====================
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const multerStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname).toLowerCase());
  }
});

const multerFileFilter = (req, file, cb) => {
  const allowed = ['.pdf', '.jpg', '.jpeg', '.png'];
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowed.includes(ext)) cb(null, true);
  else cb(new Error('Only PDF, JPG, JPEG and PNG files are allowed'), false);
};

const upload = multer({
  storage: multerStorage,
  fileFilter: multerFileFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // 5 MB
});

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
// Serve uploaded files statically
app.use('/uploads', express.static(uploadsDir));

// Root route
app.get('/', (req, res) => {
  res.json({
    name: 'HRMS Backend API',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      health: '/api/health',
      dashboard: '/api/dashboard/stats',
      activities: '/api/dashboard/activities',
      events: '/api/dashboard/events',
      employees: '/api/employees',
      departments: '/api/departments'
    }
  });
});

// Helper functions
const getTimeAgo = (dateStr) => {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHrs = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  
  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins} minutes ago`;
  if (diffHrs < 24) return `${diffHrs} hours ago`;
  return `${diffDays} days ago`;
};

// Dynamic status calculation based on approved leaves
// - If admin explicitly set 'inactive', keep it inactive (employee left org)
// - If employee has approved leave for today, show 'onleave'
// - Otherwise, show 'active'
const getDynamicStatus = (employeeId, storedStatus, leaveRequests) => {
  // If admin explicitly set inactive, keep it (employee left organization)
  if (storedStatus === 'inactive') {
    return 'inactive';
  }
  
  // Check if employee has approved leave for today
  const today = new Date().toISOString().split('T')[0];
  const hasApprovedLeaveToday = leaveRequests.some(lr => {
    if (lr.employee_id !== employeeId) return false;
    if (lr.status !== 'approved') return false;
    // Check if today falls within the leave period
    return lr.start_date <= today && lr.end_date >= today;
  });
  
  if (hasApprovedLeaveToday) {
    return 'onleave';
  }
  
  // Default to active
  return 'active';
};

// Get leave info for an employee if they're on leave today
const getLeaveInfo = (employeeId, leaveRequests, leaveTypes) => {
  const today = new Date().toISOString().split('T')[0];
  const todayLeave = leaveRequests.find(lr => {
    if (lr.employee_id !== employeeId) return false;
    if (lr.status !== 'approved') return false;
    return lr.start_date <= today && lr.end_date >= today;
  });
  
  if (todayLeave) {
    const leaveType = leaveTypes.find(lt => lt.id === todayLeave.leave_type_id);
    return {
      leave_type: leaveType ? leaveType.name : 'Leave',
      start_date: todayLeave.start_date,
      end_date: todayLeave.end_date,
      days: todayLeave.days
    };
  }
  return null;
};

// ==================== HIERARCHY HELPER FUNCTIONS ====================

// Get direct reports (employees who directly report to this person)
const getDirectReports = (employeeId, employees) => {
  return employees.filter(e => e.reporting_manager_id === employeeId);
};

// Get all subordinates recursively (direct + indirect reports)
const getAllSubordinates = (employeeId, employees, visited = new Set()) => {
  if (visited.has(employeeId)) return []; // Prevent infinite loops
  visited.add(employeeId);
  
  const directReports = getDirectReports(employeeId, employees);
  let allSubordinates = [...directReports];
  
  directReports.forEach(report => {
    const subReports = getAllSubordinates(report.id, employees, visited);
    allSubordinates = [...allSubordinates, ...subReports];
  });
  
  return allSubordinates;
};

// Get hierarchy chain upwards (from employee to top)
const getHierarchyChain = (employeeId, employees) => {
  const chain = [];
  let currentId = employeeId;
  const visited = new Set();
  
  while (currentId && !visited.has(currentId)) {
    visited.add(currentId);
    const employee = employees.find(e => e.id === currentId);
    if (employee) {
      chain.push(employee);
      currentId = employee.reporting_manager_id;
    } else {
      break;
    }
  }
  
  return chain;
};

// Check if employeeA is a subordinate of employeeB (directly or indirectly)
const isSubordinateOf = (employeeAId, employeeBId, employees) => {
  const subordinates = getAllSubordinates(employeeBId, employees);
  return subordinates.some(sub => sub.id === employeeAId);
};

// Get complete hierarchy for a manager (their boss + themselves + all subordinates)
const getManagerHierarchy = (employeeId, employees) => {
  const employee = employees.find(e => e.id === employeeId);
  if (!employee) return [];
  
  // Get the chain upwards (including self)
  const chain = getHierarchyChain(employeeId, employees);
  
  // Get all subordinates
  const subordinates = getAllSubordinates(employeeId, employees);
  
  // Combine: all people above + self + all people below, remove duplicates
  const allIds = new Set([...chain.map(e => e.id), ...subordinates.map(e => e.id)]);
  return employees.filter(e => allIds.has(e.id));
};

// ==================== AUTHENTICATION ENDPOINTS ====================

// Login
app.post('/api/auth/login', (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }
    
    // Find user by username
    const user = store.data.users.find(u => u.username.toLowerCase() === username.toLowerCase());
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }
    
    // Check password
    if (user.password !== password) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }
    
    // Get employee details
    const employee = store.data.employees.find(e => e.id === user.employee_id);
    const role = store.data.roles.find(r => r.id === user.role_id);
    
    // Update last login
    user.last_login = new Date().toISOString();
    store.save();
    
    res.json({
      success: true,
      user: {
        id: user.id,
        employee_id: user.employee_id,
        username: user.username,
        email: user.email,
        role_id: user.role_id,
        role_name: role ? role.name : 'Unknown',
        employee_name: employee ? `${employee.first_name} ${employee.last_name}` : 'Unknown',
        avatar_color: employee ? employee.avatar_color : 'blue',
        position: employee ? employee.position : 'Employee'
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Login failed' });
  }
});

// Change password
app.post('/api/auth/change-password', (req, res) => {
  try {
    const { user_id, current_password, new_password } = req.body;
    
    const user = store.data.users.find(u => u.id === user_id);
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Verify current password
    if (user.password !== current_password) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }
    
    // Validate new password
    if (!new_password || new_password.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters' });
    }
    
    // Update password
    user.password = new_password;
    store.save();
    
    res.json({ success: true, message: 'Password changed successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to change password' });
  }
});

// Admin reset password (no current password required)
app.post('/api/auth/reset-password', (req, res) => {
  try {
    const { user_id, new_password, admin_id } = req.body;
    
    // Verify admin
    const admin = store.data.users.find(u => u.id === admin_id);
    if (!admin || admin.role_id !== 1) {
      return res.status(403).json({ error: 'Only admins can reset passwords' });
    }
    
    const user = store.data.users.find(u => u.id === user_id);
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Validate new password
    if (!new_password || new_password.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters' });
    }
    
    // Update password
    user.password = new_password;
    store.save();
    
    // Log activity
    store.data.activities.unshift({
      id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
      activity_type: 'password_reset',
      description: `Password reset for ${user.username} by admin`,
      employee_id: user.employee_id,
      created_at: new Date().toISOString(),
      status: 'info'
    });
    store.save();
    
    res.json({ success: true, message: 'Password reset successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to reset password' });
  }
});

// ==================== DASHBOARD ENDPOINTS ====================

// Get dashboard stats
app.get('/api/dashboard/stats', (req, res) => {
  try {
    const { user_id, role_id } = req.query;
    const roleId = parseInt(role_id) || 0;
    const userId = parseInt(user_id) || 0;
    const data = store.data;
    
    // Calculate dynamic status for all employees based on approved leaves
    const employeesWithDynamicStatus = data.employees.map(emp => ({
      ...emp,
      status: getDynamicStatus(emp.id, emp.status, data.leave_requests)
    }));
    
    // Total employees (active + on leave, excluding inactive)
    const totalEmployees = employeesWithDynamicStatus.filter(e => e.status !== 'inactive').length;
    
    // Present today
    const today = new Date().toISOString().split('T')[0];
    const todayAttendance = data.attendance.filter(a => a.date === today);
    const presentToday = todayAttendance.filter(a => a.status === 'present').length;
    const onLeaveToday = employeesWithDynamicStatus.filter(e => e.status === 'onleave').length;
    
    // Calculate attendance percentage
    const activeEmployees = employeesWithDynamicStatus.filter(e => e.status === 'active').length;
    const attendancePercentage = activeEmployees > 0 
      ? Math.round((presentToday / activeEmployees) * 100) 
      : 0;
    
    // Monthly payroll
    const currentMonth = new Date().getMonth() + 1;
    const currentYear = new Date().getFullYear();
    const monthlyPayroll = data.payroll
      .filter(p => p.month === currentMonth && p.year === currentYear)
      .reduce((sum, p) => sum + p.net_salary, 0);
    
    // Previous month payroll
    const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1;
    const prevYear = currentMonth === 1 ? currentYear - 1 : currentYear;
    const prevMonthPayroll = data.payroll
      .filter(p => p.month === prevMonth && p.year === prevYear)
      .reduce((sum, p) => sum + p.net_salary, 0);
    
    // Payroll change percentage
    let payrollChange = 0;
    if (prevMonthPayroll > 0) {
      payrollChange = ((monthlyPayroll - prevMonthPayroll) / prevMonthPayroll * 100).toFixed(1);
    }
    
    // Pending approvals — filtered by role/hierarchy
    let allPending = data.leave_requests.filter(lr => lr.status === 'pending');
    let pendingApprovals;
    if (roleId === 2 && userId) {
      const subordinates = getAllSubordinates(userId, data.employees);
      const subordinateIds = subordinates.map(s => s.id);
      pendingApprovals = allPending.filter(lr => subordinateIds.includes(lr.employee_id)).length;
    } else if (roleId === 3) {
      pendingApprovals = 0;
    } else {
      // Admin or no role provided → all pending
      pendingApprovals = allPending.length;
    }

    res.json({
      totalEmployees,
      presentToday,
      onLeave: onLeaveToday,
      attendancePercentage,
      monthlyPayroll,
      prevMonthPayroll,
      payrollChange: parseFloat(payrollChange),
      pendingApprovals
    });
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get recent activities
app.get('/api/dashboard/activities', (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const data = store.data;
    
    const activities = data.activities
      .sort((a, b) => new Date(b.created_at || b.timestamp) - new Date(a.created_at || a.timestamp))
      .slice(0, limit)
      .map(a => {
        const dateField = a.created_at || a.timestamp;
        const employee = a.employee_id ? data.employees.find(e => e.id === a.employee_id) : null;
        return {
          id: a.id,
          type: a.activity_type || a.type,
          description: a.description || a.message,
          status: a.status,
          createdAt: dateField,
          timeAgo: getTimeAgo(dateField),
          employee: employee ? {
            name: `${employee.first_name} ${employee.last_name}`,
            avatarColor: employee.avatar_color
          } : null
        };
      });
    
    res.json(activities);
  } catch (error) {
    console.error('Error fetching activities:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all activities (for View All)
app.get('/api/activities', (req, res) => {
  try {
    const data = store.data;
    
    const activities = data.activities
      .sort((a, b) => new Date(b.created_at || b.timestamp) - new Date(a.created_at || a.timestamp))
      .map(a => {
        const dateField = a.created_at || a.timestamp;
        const employee = a.employee_id ? data.employees.find(e => e.id === a.employee_id) : null;
        return {
          id: a.id,
          type: a.activity_type || a.type,
          description: a.description || a.message,
          status: a.status,
          createdAt: dateField,
          timeAgo: getTimeAgo(dateField),
          employee: employee ? {
            id: employee.id,
            name: `${employee.first_name} ${employee.last_name}`,
            avatarColor: employee.avatar_color
          } : null
        };
      });
    
    res.json(activities);
  } catch (error) {
    console.error('Error fetching all activities:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get upcoming events
app.get('/api/dashboard/events', (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const today = new Date().toISOString().split('T')[0];
    const data = store.data;
    
    const events = data.events
      .filter(e => e.event_date >= today)
      .sort((a, b) => {
        const dateCompare = a.event_date.localeCompare(b.event_date);
        if (dateCompare !== 0) return dateCompare;
        if (!a.event_time) return 1;
        if (!b.event_time) return -1;
        return a.event_time.localeCompare(b.event_time);
      })
      .slice(0, limit)
      .map(e => ({
        id: e.id,
        title: e.title,
        description: e.description,
        type: e.event_type,
        date: e.event_date,
        time: e.event_time,
        allDay: e.all_day
      }));
    
    res.json(events);
  } catch (error) {
    console.error('Error fetching events:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all events
app.get('/api/events', (req, res) => {
  try {
    const { month, year } = req.query;
    let events = store.data.events;
    
    if (month && year) {
      events = events.filter(e => {
        const eventDate = new Date(e.event_date);
        return eventDate.getMonth() + 1 === parseInt(month) && eventDate.getFullYear() === parseInt(year);
      });
    }
    
    res.json(events.sort((a, b) => a.event_date.localeCompare(b.event_date)));
  } catch (error) {
    console.error('Error fetching all events:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new event
app.post('/api/events', (req, res) => {
  try {
    const { title, description, type, date, time, allDay } = req.body;
    
    const newId = Math.max(...store.data.events.map(e => e.id), 0) + 1;
    const newEvent = {
      id: newId,
      title,
      description,
      event_type: type,
      event_date: date,
      event_time: time || null,
      all_day: allDay || false
    };
    
    store.data.events.push(newEvent);
    store.save();
    
    res.status(201).json({ id: newId, message: 'Event created successfully', event: newEvent });
  } catch (error) {
    console.error('Error creating event:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete event
app.delete('/api/events/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    store.data.events = store.data.events.filter(e => e.id !== id);
    store.save();
    res.json({ message: 'Event deleted successfully' });
  } catch (error) {
    console.error('Error deleting event:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==================== EMPLOYEES ENDPOINTS ====================

// Get all employees
app.get('/api/employees', (req, res) => {
  try {
    const { search, department, status } = req.query;
    const data = store.data;
    
    let employees = data.employees.map(emp => {
      const dept = data.departments.find(d => d.id === emp.department_id);
      // Check if this employee is a department head
      const headOfDept = data.departments.find(d => d.head_id === emp.id);
      // Calculate dynamic status based on approved leaves
      const dynamicStatus = getDynamicStatus(emp.id, emp.status, data.leave_requests);
      const leaveInfo = dynamicStatus === 'onleave' ? getLeaveInfo(emp.id, data.leave_requests, data.leave_types) : null;
      
      return {
        ...emp,
        status: dynamicStatus,
        leave_info: leaveInfo,
        department_name: dept ? dept.name : null,
        is_department_head: headOfDept ? true : false,
        head_of_department: headOfDept ? headOfDept.name : null
      };
    });
    
    if (search) {
      const searchLower = search.toLowerCase();
      employees = employees.filter(e => 
        e.first_name.toLowerCase().includes(searchLower) ||
        e.last_name.toLowerCase().includes(searchLower) ||
        e.email.toLowerCase().includes(searchLower) ||
        e.employee_id.toLowerCase().includes(searchLower)
      );
    }
    
    if (department && department !== 'All Departments') {
      employees = employees.filter(e => e.department_name === department);
    }
    
    if (status && status !== 'All Status') {
      employees = employees.filter(e => e.status === status.toLowerCase());
    }
    
    res.json(employees);
  } catch (error) {
    console.error('Error fetching employees:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get employee by ID
app.get('/api/employees/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const data = store.data;
    const employee = data.employees.find(e => e.id === id);
    
    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    
    const dept = data.departments.find(d => d.id === employee.department_id);
    // Calculate dynamic status based on approved leaves
    const dynamicStatus = getDynamicStatus(employee.id, employee.status, data.leave_requests);
    const leaveInfo = dynamicStatus === 'onleave' ? getLeaveInfo(employee.id, data.leave_requests, data.leave_types) : null;
    
    res.json({ 
      ...employee, 
      status: dynamicStatus,
      leave_info: leaveInfo,
      department_name: dept ? dept.name : null 
    });
  } catch (error) {
    console.error('Error fetching employee:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get employee stats
app.get('/api/employees/stats/overview', (req, res) => {
  try {
    const data = store.data;
    
    // Calculate dynamic status for all employees
    const employeesWithDynamicStatus = data.employees.map(emp => ({
      ...emp,
      status: getDynamicStatus(emp.id, emp.status, data.leave_requests)
    }));
    
    const total = employeesWithDynamicStatus.length;
    const active = employeesWithDynamicStatus.filter(e => e.status === 'active').length;
    const onLeave = employeesWithDynamicStatus.filter(e => e.status === 'onleave').length;
    const inactive = employeesWithDynamicStatus.filter(e => e.status === 'inactive').length;
    const departments = data.departments.length;
    
    res.json({ total, active, onLeave, inactive, departments });
  } catch (error) {
    console.error('Error fetching employee stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get my team (subordinates) for a manager
app.get('/api/employees/my-team/:managerId', (req, res) => {
  try {
    const managerId = parseInt(req.params.managerId);
    const data = store.data;
    
    // Get all subordinates (direct and indirect)
    const subordinates = getAllSubordinates(managerId, data.employees);
    const subordinateIds = subordinates.map(e => e.id);
    
    // Enrich with department and status info
    const enrichedSubordinates = subordinates.map(emp => {
      const dept = data.departments.find(d => d.id === emp.department_id);
      const dynamicStatus = getDynamicStatus(emp.id, emp.status, data.leave_requests);
      const leaveInfo = dynamicStatus === 'onleave' ? getLeaveInfo(emp.id, data.leave_requests, data.leave_types) : null;
      const reportingManager = data.employees.find(e => e.id === emp.reporting_manager_id);
      
      return {
        ...emp,
        name: `${emp.first_name} ${emp.last_name}`,
        status: dynamicStatus,
        leave_info: leaveInfo,
        department_name: dept ? dept.name : null,
        reporting_manager_name: reportingManager ? `${reportingManager.first_name} ${reportingManager.last_name}` : null
      };
    });
    
    res.json({
      team: enrichedSubordinates,
      subordinateIds: subordinateIds,
      managerId: managerId
    });
  } catch (error) {
    console.error('Error fetching team:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get team stats for a manager
app.get('/api/employees/my-team/:managerId/stats', (req, res) => {
  try {
    const managerId = parseInt(req.params.managerId);
    const data = store.data;
    
    // Get all subordinates
    const subordinates = getAllSubordinates(managerId, data.employees);
    
    // Calculate stats with dynamic status
    const subordinatesWithStatus = subordinates.map(emp => ({
      ...emp,
      status: getDynamicStatus(emp.id, emp.status, data.leave_requests)
    }));
    
    const total = subordinatesWithStatus.length;
    const active = subordinatesWithStatus.filter(e => e.status === 'active').length;
    const onLeave = subordinatesWithStatus.filter(e => e.status === 'onleave').length;
    const inactive = subordinatesWithStatus.filter(e => e.status === 'inactive').length;
    
    // Get unique departments
    const deptIds = new Set(subordinates.map(e => e.department_id).filter(Boolean));
    
    res.json({ total, active, onLeave, inactive, departments: deptIds.size });
  } catch (error) {
    console.error('Error fetching team stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get organization hierarchy for a specific employee (their view)
app.get('/api/organization/my-hierarchy/:employeeId', (req, res) => {
  try {
    const employeeId = parseInt(req.params.employeeId);
    const data = store.data;
    const { role_id } = req.query; // Optional: pass user's role
    
    const employee = data.employees.find(e => e.id === employeeId);
    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    
    // Get hierarchy chain upwards (including self)
    const hierarchyChain = getHierarchyChain(employeeId, data.employees);
    
    // Get all subordinates
    const subordinates = getAllSubordinates(employeeId, data.employees);
    
    // Combine all relevant employees
    const relevantIds = new Set([
      ...hierarchyChain.map(e => e.id),
      ...subordinates.map(e => e.id)
    ]);
    
    const relevantEmployees = data.employees
      .filter(e => relevantIds.has(e.id))
      .map(emp => {
        const dept = data.departments.find(d => d.id === emp.department_id);
        const dynamicStatus = getDynamicStatus(emp.id, emp.status, data.leave_requests);
        const leaveInfo = dynamicStatus === 'onleave' ? getLeaveInfo(emp.id, data.leave_requests, data.leave_types) : null;
        
        // Determine if this person is editable by the requesting employee
        const isSubordinate = subordinates.some(sub => sub.id === emp.id);
        const canEdit = isSubordinate; // Can only edit subordinates
        
        return {
          ...emp,
          status: dynamicStatus,
          leave_info: leaveInfo,
          department_name: dept ? dept.name : null,
          can_edit: canEdit,
          is_subordinate: isSubordinate,
          is_self: emp.id === employeeId
        };
      });
    
    // Build hierarchical structure
    const buildHierarchy = (managerId) => {
      return relevantEmployees
        .filter(e => e.reporting_manager_id === managerId && e.status !== 'inactive')
        .map(e => ({
          id: e.id,
          name: `${e.first_name} ${e.last_name}`,
          role: e.role,
          department: e.department_name,
          avatar_color: e.avatar_color,
          status: e.status,
          leave_info: e.leave_info,
          can_edit: e.can_edit,
          is_self: e.is_self,
          directReports: buildHierarchy(e.id)
        }));
    };
    
    // Find the top of the chain (person with no reporting manager in our set)
    const topPerson = hierarchyChain[hierarchyChain.length - 1];
    const topEnriched = relevantEmployees.find(e => e.id === topPerson?.id);
    
    const hierarchy = topEnriched ? [{
      id: topEnriched.id,
      name: `${topEnriched.first_name} ${topEnriched.last_name}`,
      role: topEnriched.role,
      department: topEnriched.department_name,
      avatar_color: topEnriched.avatar_color,
      status: topEnriched.status,
      leave_info: topEnriched.leave_info,
      can_edit: topEnriched.can_edit,
      is_self: topEnriched.is_self,
      directReports: buildHierarchy(topEnriched.id)
    }] : [];
    
    res.json({
      hierarchy,
      subordinate_ids: subordinates.map(s => s.id),
      my_team_count: subordinates.length
    });
  } catch (error) {
    console.error('Error fetching hierarchy:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Check if user can approve leave for an employee
app.get('/api/leave-requests/can-approve/:approverId/:employeeId', (req, res) => {
  try {
    const approverId = parseInt(req.params.approverId);
    const employeeId = parseInt(req.params.employeeId);
    const data = store.data;
    
    // Get approver's user info
    const approverUser = data.users.find(u => u.employee_id === approverId);
    
    // Admin can approve anyone's leave (except their own)
    if (approverUser && approverUser.role_id === 1) {
      return res.json({ can_approve: approverId !== employeeId, reason: 'admin' });
    }
    
    // Check if employee is a subordinate of approver
    const isSubordinate = isSubordinateOf(employeeId, approverId, data.employees);
    
    res.json({ 
      can_approve: isSubordinate, 
      reason: isSubordinate ? 'direct_manager' : 'not_in_hierarchy' 
    });
  } catch (error) {
    console.error('Error checking approval permission:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create employee
app.post('/api/employees', (req, res) => {
  try {
    const newId = Math.max(...store.data.employees.map(e => e.id), 0) + 1;
    // Generate employee_id with company prefix (DB for Dream Bot)
    // Find the highest existing number from DB prefix
    const existingDbIds = store.data.employees
      .map(e => e.employee_id)
      .filter(id => id && id.startsWith('DB'))
      .map(id => parseInt(id.replace('DB', ''), 10))
      .filter(n => !isNaN(n));
    const nextDbNum = existingDbIds.length > 0 ? Math.max(...existingDbIds) + 1 : newId;
    const employee_id = `DB${String(nextDbNum).padStart(3, '0')}`;
    
    const employeeData = { ...req.body };
    
    // Resolve department_name to department_id
    if (employeeData.department_name && !employeeData.department_id) {
      const dept = store.data.departments.find(d => d.name === employeeData.department_name);
      if (dept) {
        employeeData.department_id = dept.id;
      }
    }
    
    // Get department info
    const department = employeeData.department_id 
      ? store.data.departments.find(d => d.id === employeeData.department_id)
      : null;
    
    // DYNAMIC HIERARCHY LOGIC
    let autoAssignedAsHead = false;
    const hierarchyRole = employeeData.hierarchy_role; // 'top_hierarchy', 'department_head', or 'employee'
    delete employeeData.hierarchy_role; // Don't store in employee record
    
    if (hierarchyRole === 'top_hierarchy') {
      // Validate no one else is top hierarchy
      const existingTop = store.data.employees.find(e => !e.reports_to && e.status !== 'inactive');
      if (existingTop) {
        return res.status(400).json({ 
          error: `${existingTop.first_name} ${existingTop.last_name} is already the top-level hierarchy. Change their role first.` 
        });
      }
      employeeData.reports_to = null;
      employeeData.reporting_manager_id = null;
      employeeData.department_id = null;
      employeeData.department_name = null;
    } else if (hierarchyRole === 'department_head' && department) {
      // Validate no one else is head of this department
      if (department.head_id) {
        const existingHead = store.data.employees.find(e => e.id === department.head_id);
        if (existingHead) {
          return res.status(400).json({ 
            error: `${existingHead.first_name} ${existingHead.last_name} is already the head of ${department.name}. Change their role first.` 
          });
        }
      }
      // Set as department head
      department.head_id = newId;
      autoAssignedAsHead = true;
      // Department head reports to CEO/top-level
      const topLevel = store.data.employees.find(e => !e.reports_to && e.status !== 'inactive');
      if (topLevel) {
        employeeData.reports_to = topLevel.id;
        employeeData.reporting_manager_id = topLevel.id;
      }
      console.log(`Assigned new employee as head of ${department.name}`);
      
      // Auto-reassign existing employees in this dept who report to CEO to the new head
      if (topLevel) {
        const employeesInDept = store.data.employees.filter(e => 
          e.department_id === department.id && e.reports_to === topLevel.id && e.id !== newId
        );
        // We'll reassign them after the employee is created (below)
      }
    } else if (department) {
      const deptHeadId = department.head_id;
      const reportingTo = employeeData.reports_to;
      
      // If department has a head → auto-assign to department head
      if (deptHeadId && (!reportingTo || reportingTo === '')) {
        employeeData.reports_to = deptHeadId;
        employeeData.reporting_manager_id = deptHeadId;
        console.log(`Auto-assigned new employee to report to department head`);
      }
      // If no department head → assign to CEO/top-level
      else if (!deptHeadId && (!reportingTo || reportingTo === '')) {
        const topLevel = store.data.employees.find(e => !e.reports_to && e.status !== 'inactive');
        if (topLevel) {
          employeeData.reports_to = topLevel.id;
          employeeData.reporting_manager_id = topLevel.id;
          console.log(`No dept head, auto-assigned new employee to report to top-level`);
        }
      }
    }
    
    const newEmployee = {
      id: newId,
      employee_id,
      ...employeeData,
      status: 'active',
      avatar_color: ['blue', 'green', 'purple', 'orange', 'pink', 'teal'][Math.floor(Math.random() * 6)]
    };
    
    store.data.employees.push(newEmployee);
    
    // AUTO-CREATE USER ACCOUNT for the new employee
    const newUserId = Math.max(...store.data.users.map(u => u.id), 0) + 1;
    const username = `${newEmployee.first_name.toLowerCase()}.${newEmployee.last_name.toLowerCase()}`.replace(/\s+/g, '');
    const newUser = {
      id: newUserId,
      employee_id: newId,
      username: username,
      email: newEmployee.email,
      role_id: 3, // Default to 'Employee' role
      status: 'active',
      last_login: null,
      created_at: new Date().toISOString().split('T')[0]
    };
    store.data.users.push(newUser);
    
    // Add activities
    const activities = [{
      id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
      employee_id: newId,
      activity_type: 'employee_added',
      description: `${newEmployee.first_name} ${newEmployee.last_name} was added to the organization`,
      status: 'success',
      created_at: new Date().toISOString()
    }];
    
    // Add activity for auto-assigned head
    if (autoAssignedAsHead && department) {
      activities.push({
        id: Math.max(...store.data.activities.map(a => a.id), 0) + 2,
        employee_id: newId,
        activity_type: 'head_assigned',
        description: `${newEmployee.first_name} ${newEmployee.last_name} was assigned as head of ${department.name}`,
        status: 'success',
        created_at: new Date().toISOString()
      });
    }
    
    store.data.activities.push(...activities);
    
    // AUTO-REASSIGN: If new employee is a department head, reassign dept employees who report to CEO
    if (autoAssignedAsHead && department) {
      const topLevel = store.data.employees.find(e => !e.reports_to && e.status !== 'inactive' && e.id !== newId);
      if (topLevel) {
        const employeesInDept = store.data.employees.filter(e => 
          e.department_id === department.id && e.reports_to === topLevel.id && e.id !== newId
        );
        employeesInDept.forEach(emp => {
          const empIndex = store.data.employees.findIndex(e => e.id === emp.id);
          if (empIndex !== -1) {
            store.data.employees[empIndex].reports_to = newId;
            store.data.employees[empIndex].reporting_manager_id = newId;
            console.log(`Reassigned ${emp.first_name} ${emp.last_name} from CEO to new dept head ${newEmployee.first_name}`);
          }
        });
        if (employeesInDept.length > 0) {
          const reassignActivity = {
            id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
            employee_id: newId,
            activity_type: 'subordinates_reassigned',
            description: `${employeesInDept.length} employee(s) in ${department.name} now report to ${newEmployee.first_name} ${newEmployee.last_name}`,
            status: 'success',
            created_at: new Date().toISOString()
          };
          store.data.activities.push(reassignActivity);
        }
      }
    }
    
    // AUTO-ALLOCATE LEAVE BALANCES for the new employee
    const currentYear = new Date().getFullYear();
    const maxBalanceId = Math.max(...store.data.leave_balances.map(b => b.id), 0);
    let balanceCounter = 0;
    
    store.data.leave_types.forEach(leaveType => {
      balanceCounter++;
      const newBalance = {
        id: maxBalanceId + balanceCounter,
        employee_id: newId,
        leave_type_id: leaveType.id,
        balance: leaveType.days_per_year,
        year: currentYear,
        used: 0
      };
      store.data.leave_balances.push(newBalance);
    });
    console.log(`Allocated ${balanceCounter} leave types for new employee ${newEmployee.first_name}`);
    
    store.save();
    
    res.status(201).json({ id: newId, message: 'Employee created successfully', employee: newEmployee, user: newUser });
  } catch (error) {
    console.error('Error creating employee:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update employee
app.put('/api/employees/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const index = store.data.employees.findIndex(e => e.id === id);
    
    if (index === -1) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    
    const updateData = { ...req.body };
    const currentEmployee = store.data.employees[index];
    const hierarchyRole = updateData.hierarchy_role; // 'top_hierarchy', 'department_head', or 'employee'
    delete updateData.hierarchy_role; // Don't store in employee record
    
    // If department_name is provided but no department_id, look up the ID
    if (updateData.department_name && !updateData.department_id) {
      const dept = store.data.departments.find(d => d.name === updateData.department_name);
      if (dept) {
        updateData.department_id = dept.id;
      }
    }
    
    // Handle hierarchy_role changes
    if (hierarchyRole === 'top_hierarchy') {
      // Validate no one else is top hierarchy
      const existingTop = store.data.employees.find(e => 
        !e.reports_to && e.status !== 'inactive' && e.id !== id
      );
      if (existingTop) {
        return res.status(400).json({ 
          error: `${existingTop.first_name} ${existingTop.last_name} (${existingTop.role}) is already the top-level hierarchy. Change their role first.` 
        });
      }
      // Remove from any department head position
      const wasHeadOf = store.data.departments.find(d => d.head_id === id);
      if (wasHeadOf) {
        wasHeadOf.head_id = null;
      }
      updateData.reports_to = null;
      updateData.reporting_manager_id = null;
      updateData.department_id = null;
      updateData.department_name = null;
    } else if (hierarchyRole === 'department_head') {
      const newDeptId = updateData.department_id || currentEmployee.department_id;
      const dept = newDeptId ? store.data.departments.find(d => d.id === newDeptId) : null;
      if (dept) {
        if (dept.head_id && dept.head_id !== id) {
          const existingHead = store.data.employees.find(e => e.id === dept.head_id);
          if (existingHead) {
            return res.status(400).json({ 
              error: `${existingHead.first_name} ${existingHead.last_name} is already the head of ${dept.name}. Change their role first.` 
            });
          }
        }
        // Remove from any other department head position
        const wasHeadOf = store.data.departments.find(d => d.head_id === id && d.id !== dept.id);
        if (wasHeadOf) {
          wasHeadOf.head_id = null;
        }
        // Set as department head
        dept.head_id = id;
        // Department heads report to CEO
        const topLevel = store.data.employees.find(e => !e.reports_to && e.status !== 'inactive' && e.id !== id);
        if (topLevel) {
          updateData.reports_to = topLevel.id;
          updateData.reporting_manager_id = topLevel.id;
        }
        
        // Auto-reassign employees in this dept who report to CEO to this new head
        if (topLevel) {
          const employeesInDept = store.data.employees.filter(e => 
            e.department_id === dept.id && e.reports_to === topLevel.id && e.id !== id
          );
          employeesInDept.forEach(emp => {
            const empIdx = store.data.employees.findIndex(e => e.id === emp.id);
            if (empIdx !== -1) {
              store.data.employees[empIdx].reports_to = id;
              store.data.employees[empIdx].reporting_manager_id = id;
              console.log(`Reassigned ${emp.first_name} ${emp.last_name} from CEO to new dept head`);
            }
          });
        }
      }
    } else if (hierarchyRole === 'employee') {
      // Remove as department head if they were one
      const wasHeadOf = store.data.departments.find(d => d.head_id === id);
      if (wasHeadOf) {
        wasHeadOf.head_id = null;
        console.log(`Removed ${currentEmployee.first_name} as head of ${wasHeadOf.name} (changed to regular employee)`);
        // Reassign subordinates in that dept to CEO
        const topLevel = store.data.employees.find(e => !e.reports_to && e.status !== 'inactive' && e.id !== id);
        const subordinatesInDept = store.data.employees.filter(e => 
          e.reporting_manager_id === id && e.department_id === wasHeadOf.id && e.id !== id
        );
        subordinatesInDept.forEach(sub => {
          const subIdx = store.data.employees.findIndex(e => e.id === sub.id);
          if (subIdx !== -1) {
            store.data.employees[subIdx].reports_to = topLevel ? topLevel.id : null;
            store.data.employees[subIdx].reporting_manager_id = topLevel ? topLevel.id : null;
          }
        });
      }
      // Was top-level (no reports_to) - now becoming regular employee, auto-assign to dept head or keep
      if (!currentEmployee.reports_to) {
        const newDeptId = updateData.department_id || currentEmployee.department_id;
        const dept = newDeptId ? store.data.departments.find(d => d.id === newDeptId) : null;
        if (dept && dept.head_id) {
          updateData.reports_to = dept.head_id;
          updateData.reporting_manager_id = dept.head_id;
        }
      }
    }
    
    // CRITICAL: Check if employee is changing departments and was a department head
    const oldDepartmentId = currentEmployee.department_id;
    const newDepartmentId = updateData.department_id !== undefined ? updateData.department_id : oldDepartmentId;
    
    // If employee was head of their old department and is moving to a different department
    if (oldDepartmentId && oldDepartmentId !== newDepartmentId) {
      const oldDept = store.data.departments.find(d => d.id === oldDepartmentId);
      if (oldDept && oldDept.head_id === id) {
        // Remove them as department head
        oldDept.head_id = null;
        console.log(`Removed ${currentEmployee.first_name} as head of ${oldDept.name} (department changed)`);
        
        // CRITICAL: Reassign all subordinates in that department to upper level
        const upperLevelManager = currentEmployee.reports_to || null; // The person this head reported to (usually CEO)
        const subordinatesInDept = store.data.employees.filter(e => 
          e.reporting_manager_id === id && e.department_id === oldDepartmentId && e.id !== id
        );
        
        subordinatesInDept.forEach(sub => {
          const subIndex = store.data.employees.findIndex(e => e.id === sub.id);
          if (subIndex !== -1) {
            store.data.employees[subIndex].reports_to = upperLevelManager;
            store.data.employees[subIndex].reporting_manager_id = upperLevelManager;
            console.log(`Reassigned ${sub.first_name} ${sub.last_name} to report to ${upperLevelManager ? 'manager ' + upperLevelManager : 'top level'}`);
          }
        });
        
        if (subordinatesInDept.length > 0) {
          const upperManager = upperLevelManager ? store.data.employees.find(e => e.id === upperLevelManager) : null;
          const reassignActivity = {
            id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
            employee_id: id,
            activity_type: 'subordinates_reassigned',
            description: `${subordinatesInDept.length} employee(s) from ${oldDept.name} reassigned to ${upperManager ? `${upperManager.first_name} ${upperManager.last_name}` : 'Top Level'} (previous head moved)`,
            status: 'info',
            created_at: new Date().toISOString()
          };
          store.data.activities.push(reassignActivity);
        }
        
        // Log activity for head removal
        const removeHeadActivity = {
          id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
          employee_id: id,
          activity_type: 'head_removed',
          description: `${currentEmployee.first_name} ${currentEmployee.last_name} is no longer head of ${oldDept.name}`,
          status: 'info',
          created_at: new Date().toISOString()
        };
        store.data.activities.push(removeHeadActivity);
      }
    }
    
    // Also check if they're reporting to someone else (not top-level) while being a dept head
    // If reporting to another department head, they should lose their head status
    if (updateData.reports_to) {
      const newManager = store.data.employees.find(e => e.id === updateData.reports_to);
      // If the new manager has a reports_to (not CEO), this person becomes a regular employee
      if (newManager && newManager.reports_to) {
        // Check if current employee was a head of any department
        const headOfDept = store.data.departments.find(d => d.head_id === id);
        if (headOfDept) {
          // CRITICAL: Reassign subordinates before removing as head
          const upperLevelManager = currentEmployee.reports_to || null;
          const subordinatesInDept = store.data.employees.filter(e => 
            e.reporting_manager_id === id && e.department_id === headOfDept.id && e.id !== id
          );
          
          subordinatesInDept.forEach(sub => {
            const subIndex = store.data.employees.findIndex(e => e.id === sub.id);
            if (subIndex !== -1) {
              store.data.employees[subIndex].reports_to = upperLevelManager;
              store.data.employees[subIndex].reporting_manager_id = upperLevelManager;
              console.log(`Reassigned ${sub.first_name} ${sub.last_name} to report to ${upperLevelManager ? 'manager ' + upperLevelManager : 'top level'}`);
            }
          });
          
          headOfDept.head_id = null;
          console.log(`Removed ${currentEmployee.first_name} as head of ${headOfDept.name} (now reporting to non-CEO)`);
          
          // Log activity
          const removeHeadActivity = {
            id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
            employee_id: id,
            activity_type: 'head_removed',
            description: `${currentEmployee.first_name} ${currentEmployee.last_name} is no longer head of ${headOfDept.name}`,
            status: 'info',
            created_at: new Date().toISOString()
          };
          store.data.activities.push(removeHeadActivity);
        }
      }
    }
    
    // Get department info (new department)
    const department = newDepartmentId 
      ? store.data.departments.find(d => d.id === newDepartmentId)
      : null;
    
    let autoAssignedAsHead = false;
    
    // If role is CEO, automatically clear department and reports_to (CEO is top-level)
    if (updateData.role === 'CEO') {
      // Also remove as head of any department
      const headOfDept = store.data.departments.find(d => d.head_id === id);
      if (headOfDept) {
        headOfDept.head_id = null;
      }
      updateData.department_id = null;
      updateData.department_name = null;
      updateData.reports_to = null;
    }
    // DYNAMIC HIERARCHY LOGIC
    else if (department) {
      // Case 1: Employee is assigned to a department
      const deptHeadId = department.head_id;
      const reportingTo = updateData.reports_to !== undefined ? updateData.reports_to : currentEmployee.reports_to;
      
      // Check if reporting to CEO/top-level (someone with no reports_to)
      const reportingManager = reportingTo ? store.data.employees.find(e => e.id === reportingTo) : null;
      const isReportingToTopLevel = reportingManager && !reportingManager.reports_to;
      
      // If no department head AND reporting to top-level → become department head
      if (!deptHeadId && isReportingToTopLevel) {
        department.head_id = id;
        autoAssignedAsHead = true;
        console.log(`Auto-assigned ${currentEmployee.first_name} as head of ${department.name}`);
      }
      // If department has a head AND it's not this employee AND no explicit reports_to set
      else if (deptHeadId && deptHeadId !== id && 
               (updateData.reports_to === undefined || updateData.reports_to === null || updateData.reports_to === '')) {
        // Auto-assign to report to department head
        updateData.reports_to = deptHeadId;
        console.log(`Auto-assigned ${currentEmployee.first_name} to report to department head`);
      }
    }
    // If reports_to is explicitly set to null/empty AND position is a top-level position, clear department
    else if ((updateData.reports_to === null || updateData.reports_to === '') && 
             ['CTO', 'CFO', 'COO', 'HR Director'].includes(updateData.role || currentEmployee.role)) {
      updateData.department_id = null;
      updateData.department_name = null;
      updateData.reports_to = null;
    }
    
    // Handle subordinate reassignment if selecting a subordinate as manager
    if (updateData.reports_to) {
      const proposedManager = store.data.employees.find(e => e.id === updateData.reports_to);
      if (proposedManager && proposedManager.reports_to === id) {
        // The proposed manager currently reports to us - reassign them first
        // Find the next level up (CEO or another manager)
        const topLevel = store.data.employees.find(e => !e.reports_to && e.status !== 'inactive');
        if (topLevel) {
          proposedManager.reports_to = topLevel.id;
          console.log(`Auto-reassigned ${proposedManager.first_name} to report to ${topLevel.first_name}`);
        }
      }
    }
    
    // Validate reports_to to prevent circular reporting
    if (updateData.reports_to !== undefined && updateData.reports_to !== null && updateData.reports_to !== '') {
      const managerId = updateData.reports_to;
      
      // Can't report to yourself
      if (managerId === id) {
        return res.status(400).json({ error: 'An employee cannot report to themselves' });
      }
      
      // Check for circular reporting (manager chain) - but allow if we auto-reassigned
      const visited = new Set([id]);
      let currentId = managerId;
      
      while (currentId) {
        if (visited.has(currentId)) {
          return res.status(400).json({ error: 'Circular reporting detected. This would create an invalid hierarchy.' });
        }
        visited.add(currentId);
        const manager = store.data.employees.find(e => e.id === currentId);
        currentId = manager?.reports_to;
      }
    }
    
    // CRITICAL: Sync reports_to and reporting_manager_id - they must be the same!
    if (updateData.reports_to !== undefined) {
      updateData.reporting_manager_id = updateData.reports_to;
    } else if (updateData.reporting_manager_id !== undefined) {
      updateData.reports_to = updateData.reporting_manager_id;
    }
    
    const oldEmployee = { ...store.data.employees[index] };
    store.data.employees[index] = { ...store.data.employees[index], ...updateData };
    const updatedEmployee = store.data.employees[index];
    
    // Ensure both fields are synced after update
    if (updatedEmployee.reports_to !== updatedEmployee.reporting_manager_id) {
      updatedEmployee.reporting_manager_id = updatedEmployee.reports_to;
      store.data.employees[index] = updatedEmployee;
    }
    
    // Log activity for significant changes
    const activities = [];
    const empName = `${updatedEmployee.first_name} ${updatedEmployee.last_name}`;
    
    // Department change
    if (updateData.department_name && oldEmployee.department_name !== updateData.department_name) {
      activities.push({
        id: Math.max(...store.data.activities.map(a => a.id), 0) + activities.length + 1,
        employee_id: id,
        activity_type: 'department_change',
        description: `${empName} transferred from ${oldEmployee.department_name || 'Top Level'} to ${updateData.department_name}`,
        status: 'success',
        created_at: new Date().toISOString()
      });
    }
    
    // Role change
    if (updateData.role && oldEmployee.role !== updateData.role) {
      activities.push({
        id: Math.max(...store.data.activities.map(a => a.id), 0) + activities.length + 1,
        employee_id: id,
        activity_type: 'role_change',
        description: `${empName} role changed from ${oldEmployee.role} to ${updateData.role}`,
        status: 'success',
        created_at: new Date().toISOString()
      });
    }
    
    // Reporting manager change
    if (updateData.reports_to !== undefined && oldEmployee.reports_to !== updateData.reports_to) {
      const oldManager = oldEmployee.reports_to 
        ? store.data.employees.find(e => e.id === oldEmployee.reports_to)
        : null;
      const newManager = updateData.reports_to 
        ? store.data.employees.find(e => e.id === updateData.reports_to)
        : null;
      activities.push({
        id: Math.max(...store.data.activities.map(a => a.id), 0) + activities.length + 1,
        employee_id: id,
        activity_type: 'reporting_change',
        description: `${empName} now reports to ${newManager ? `${newManager.first_name} ${newManager.last_name}` : 'Top Level (CEO)'}`,
        status: 'success',
        created_at: new Date().toISOString()
      });
    }
    
    // Status change
    if (updateData.status && oldEmployee.status !== updateData.status) {
      activities.push({
        id: Math.max(...store.data.activities.map(a => a.id), 0) + activities.length + 1,
        employee_id: id,
        activity_type: 'status_change',
        description: `${empName} status changed to ${updateData.status}`,
        status: 'success',
        created_at: new Date().toISOString()
      });
    }
    
    // Auto-assigned as department head
    if (autoAssignedAsHead && department) {
      activities.push({
        id: Math.max(...store.data.activities.map(a => a.id), 0) + activities.length + 1,
        employee_id: id,
        activity_type: 'head_assigned',
        description: `${empName} was assigned as head of ${department.name}`,
        status: 'success',
        created_at: new Date().toISOString()
      });
    }
    
    // Add all activities
    if (activities.length > 0) {
      store.data.activities.push(...activities);
    }
    
    // SYNC employee changes with linked user account
    const linkedUser = store.data.users.find(u => u.employee_id === id);
    if (linkedUser) {
      // Sync status
      if (updateData.status) {
        linkedUser.status = updateData.status;
      }
      // Sync email
      if (updateData.email) {
        linkedUser.email = updateData.email;
      }
      // Update username if name changed
      if (updateData.first_name || updateData.last_name) {
        const firstName = updateData.first_name || updatedEmployee.first_name;
        const lastName = updateData.last_name || updatedEmployee.last_name;
        linkedUser.username = `${firstName.toLowerCase()}.${lastName.toLowerCase()}`.replace(/\s+/g, '');
      }
    }
    
    store.save();
    
    res.json({ message: 'Employee updated successfully', employee: store.data.employees[index] });
  } catch (error) {
    console.error('Error updating employee:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete employee
app.delete('/api/employees/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const employee = store.data.employees.find(e => e.id === id);
    
    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    
    // Remove as department head if they were one
    const headOfDept = store.data.departments.find(d => d.head_id === id);
    if (headOfDept) {
      headOfDept.head_id = null;
    }
    
    // Delete linked user account
    store.data.users = store.data.users.filter(u => u.employee_id !== id);
    
    // Reassign direct reports to the deleted employee's manager
    store.data.employees.forEach(emp => {
      if (emp.reports_to === id) {
        emp.reports_to = employee.reports_to || null;
      }
    });
    
    // Add activity
    const activity = {
      id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
      employee_id: null,
      activity_type: 'employee_removed',
      description: `${employee.first_name} ${employee.last_name} was removed from the organization`,
      status: 'warning',
      created_at: new Date().toISOString()
    };
    store.data.activities.push(activity);
    
    store.data.employees = store.data.employees.filter(e => e.id !== id);
    store.save();
    
    res.json({ message: 'Employee deleted successfully' });
  } catch (error) {
    console.error('Error deleting employee:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==================== DEPARTMENTS ENDPOINTS ====================

// Get all departments
app.get('/api/departments', (req, res) => {
  try {
    const data = store.data;
    
    const departments = data.departments.map(dept => {
      const head = data.employees.find(e => e.id === dept.head_id);
      const employeeCount = data.employees.filter(e => e.department_id === dept.id).length;
      
      return {
        ...dept,
        head_name: head ? `${head.first_name} ${head.last_name}` : null,
        employee_count: employeeCount
      };
    });
    
    res.json(departments);
  } catch (error) {
    console.error('Error fetching departments:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get department stats
app.get('/api/departments/stats', (req, res) => {
  try {
    const data = store.data;
    
    const totalDepartments = data.departments.length;
    const totalEmployees = data.employees.length;
    
    // Find largest department
    const deptCounts = data.departments.map(d => ({
      name: d.name,
      count: data.employees.filter(e => e.department_id === d.id).length
    }));
    
    const largest = deptCounts.sort((a, b) => b.count - a.count)[0];
    const averageTeamSize = Math.round(totalEmployees / totalDepartments);
    
    res.json({
      totalDepartments,
      totalEmployees,
      largestDepartment: largest?.name || 'N/A',
      largestDepartmentCount: largest?.count || 0,
      averageTeamSize
    });
  } catch (error) {
    console.error('Error fetching department stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new department
app.post('/api/departments', (req, res) => {
  try {
    const { name, description, head_id } = req.body;
    
    // Check if department name already exists
    const existing = store.data.departments.find(d => d.name.toLowerCase() === name.toLowerCase());
    if (existing) {
      return res.status(400).json({ error: 'Department with this name already exists' });
    }
    
    const newId = Math.max(...store.data.departments.map(d => d.id), 0) + 1;
    const newDept = {
      id: newId,
      name,
      description: description || '',
      head_id: head_id || null
    };
    
    store.data.departments.push(newDept);
    store.save();
    
    res.status(201).json({ message: 'Department created successfully', department: newDept });
  } catch (error) {
    console.error('Error creating department:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update department
app.put('/api/departments/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const index = store.data.departments.findIndex(d => d.id === id);
    
    if (index === -1) {
      return res.status(404).json({ error: 'Department not found' });
    }
    
    const oldHeadId = store.data.departments[index].head_id;
    const newHeadId = req.body.head_id !== undefined ? req.body.head_id : oldHeadId;
    
    // If head_id is changing, update subordinates to report to new head
    if (newHeadId && newHeadId !== oldHeadId) {
      console.log(`Department ${id} head changing from ${oldHeadId} to ${newHeadId}`);
      
      // Find all employees in this department who should report to the new head
      const subordinates = store.data.employees.filter(emp => 
        emp.department_id === id && emp.id !== newHeadId
      );
      
      subordinates.forEach(sub => {
        const subIndex = store.data.employees.findIndex(e => e.id === sub.id);
        if (subIndex !== -1) {
          store.data.employees[subIndex].reports_to = newHeadId;
          store.data.employees[subIndex].reporting_manager_id = newHeadId;
          console.log(`Updated ${sub.first_name} ${sub.last_name} to report to new head ${newHeadId}`);
        }
      });
      
      // Update the new head's role to Manager if not already
      const newHeadIndex = store.data.employees.findIndex(e => e.id === newHeadId);
      if (newHeadIndex !== -1 && store.data.employees[newHeadIndex].role_id !== 1) {
        store.data.employees[newHeadIndex].role_id = 2; // Manager role
        // Update corresponding user
        const userIndex = store.data.users.findIndex(u => u.employee_id === newHeadId);
        if (userIndex !== -1) {
          store.data.users[userIndex].role_id = 2;
        }
        console.log(`Promoted ${store.data.employees[newHeadIndex].first_name} to Manager role`);
      }
    }
    
    store.data.departments[index] = { ...store.data.departments[index], ...req.body };
    store.save();
    
    res.json({ message: 'Department updated successfully', department: store.data.departments[index] });
  } catch (error) {
    console.error('Error updating department:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get eligible employees to become department head
app.get('/api/departments/:id/eligible-heads', (req, res) => {
  try {
    const deptId = parseInt(req.params.id);
    
    const dept = store.data.departments.find(d => d.id === deptId);
    if (!dept) {
      return res.status(404).json({ error: 'Department not found' });
    }
    
    // Get all department head IDs (excluding current department)
    const otherDeptHeadIds = new Set(
      store.data.departments
        .filter(d => d.id !== deptId && d.head_id)
        .map(d => d.head_id)
    );
    
    // Get eligible employees:
    // - Active employees
    // - NOT top-level executives (have reports_to)
    // - NOT already head of another department
    const eligibleEmployees = store.data.employees
      .filter(emp => {
        // Must be active
        if (emp.status !== 'active') return false;
        // Cannot be top-level executive (must have a reports_to)
        if (!emp.reports_to) return false;
        // Cannot be head of another department
        if (otherDeptHeadIds.has(emp.id)) return false;
        return true;
      })
      .map(emp => {
        const empDept = store.data.departments.find(d => d.id === emp.department_id);
        return {
          id: emp.id,
          name: `${emp.first_name} ${emp.last_name}`,
          role: emp.role,
          department_id: emp.department_id,
          department_name: empDept ? empDept.name : null,
          avatar_color: emp.avatar_color,
          is_current_head: dept.head_id === emp.id,
          is_in_department: emp.department_id === deptId
        };
      })
      .sort((a, b) => {
        // Sort: current department first, then alphabetically
        if (a.is_in_department && !b.is_in_department) return -1;
        if (!a.is_in_department && b.is_in_department) return 1;
        return a.name.localeCompare(b.name);
      });
    
    res.json(eligibleEmployees);
  } catch (error) {
    console.error('Error fetching eligible heads:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Set department head
app.post('/api/departments/:id/set-head', (req, res) => {
  try {
    const deptId = parseInt(req.params.id);
    const { employee_id } = req.body;
    
    const deptIndex = store.data.departments.findIndex(d => d.id === deptId);
    if (deptIndex === -1) {
      return res.status(404).json({ error: 'Department not found' });
    }
    
    const dept = store.data.departments[deptIndex];
    const oldHeadId = dept.head_id;
    
    if (employee_id) {
      const empIndex = store.data.employees.findIndex(e => e.id === employee_id);
      if (empIndex === -1) {
        return res.status(404).json({ error: 'Employee not found' });
      }
      
      const employee = store.data.employees[empIndex];
      
      // Check if employee is top-level (CEO/top executive)
      if (!employee.reports_to) {
        return res.status(400).json({ error: 'Top-level executives cannot be department heads. They are at organization level.' });
      }
      
      // Check if employee is already head of another department
      const existingHeadDept = store.data.departments.find(d => d.id !== deptId && d.head_id === employee_id);
      if (existingHeadDept) {
        return res.status(400).json({ error: `This employee is already head of ${existingHeadDept.name}. Remove them from that role first.` });
      }
      
      // If employee is from different department, transfer them
      if (employee.department_id !== deptId) {
        const oldDeptName = store.data.departments.find(d => d.id === employee.department_id)?.name || 'Unknown';
        store.data.employees[empIndex].department_id = deptId;
        store.data.employees[empIndex].department_name = dept.name;
        
        // Add transfer activity
        const transferActivity = {
          id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
          employee_id: employee_id,
          activity_type: 'employee_transfer',
          description: `${employee.first_name} ${employee.last_name} transferred from ${oldDeptName} to ${dept.name}`,
          status: 'success',
          created_at: new Date().toISOString()
        };
        store.data.activities.push(transferActivity);
      }
      
      dept.head_id = employee_id;

      // Department heads report to the top-level executive (CEO)
      const topPerson = store.data.employees.find(e => !e.reports_to && e.status !== 'inactive' && e.id !== employee_id);
      if (topPerson) {
        store.data.employees[empIndex].reports_to = topPerson.id;
        store.data.employees[empIndex].reporting_manager_id = topPerson.id;
      }
      
      // AUTO-PROMOTE: Update user role to Manager (role_id: 2) when becoming department head
      const userIndex = store.data.users.findIndex(u => u.employee_id === employee_id);
      if (userIndex !== -1) {
        const user = store.data.users[userIndex];
        // Only promote if not already Admin (role_id: 1)
        if (user.role_id === 3) { // Employee
          store.data.users[userIndex].role_id = 2; // Manager
          console.log(`Auto-promoted ${employee.first_name} ${employee.last_name} to Manager role`);
          
          // Add promotion activity
          const promotionActivity = {
            id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
            employee_id: employee_id,
            activity_type: 'role_promotion',
            description: `${employee.first_name} ${employee.last_name} promoted to Manager (became department head of ${dept.name})`,
            status: 'success',
            created_at: new Date().toISOString()
          };
          store.data.activities.push(promotionActivity);
        }
      }
      
      // Add activity log
      const activity = {
        id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
        employee_id: employee_id,
        activity_type: 'department_head_change',
        description: `${employee.first_name} ${employee.last_name} was assigned as head of ${dept.name}`,
        status: 'success',
        created_at: new Date().toISOString()
      };
      store.data.activities.push(activity);
    } else {
      // Clear department head
      dept.head_id = null;
    }
    
    // AUTO-DEMOTE: If old head is no longer head of any department, demote to Employee
    if (oldHeadId && oldHeadId !== employee_id) {
      const isStillHeadSomewhere = store.data.departments.some(d => d.id !== deptId && d.head_id === oldHeadId);
      if (!isStillHeadSomewhere) {
        const oldUserIndex = store.data.users.findIndex(u => u.employee_id === oldHeadId);
        if (oldUserIndex !== -1) {
          const oldUser = store.data.users[oldUserIndex];
          // Only demote if currently Manager (not Admin)
          if (oldUser.role_id === 2) { // Manager
            store.data.users[oldUserIndex].role_id = 3; // Employee
            const oldEmployee = store.data.employees.find(e => e.id === oldHeadId);
            const oldEmpName = oldEmployee ? `${oldEmployee.first_name} ${oldEmployee.last_name}` : 'Unknown';
            console.log(`Auto-demoted ${oldEmpName} to Employee role (no longer department head)`);
            
            // Add demotion activity
            const demotionActivity = {
              id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
              employee_id: oldHeadId,
              activity_type: 'role_demotion',
              description: `${oldEmpName} role changed to Employee (no longer a department head)`,
              status: 'info',
              created_at: new Date().toISOString()
            };
            store.data.activities.push(demotionActivity);
          }
        }
      }
    }
    
    store.data.departments[deptIndex] = dept;
    store.save();
    
    res.json({ message: 'Department head updated successfully', department: dept });
  } catch (error) {
    console.error('Error setting department head:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete department
app.delete('/api/departments/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    
    // Check if department has employees
    const hasEmployees = store.data.employees.some(e => e.department_id === id);
    if (hasEmployees) {
      return res.status(400).json({ error: 'Cannot delete department with employees. Move employees first.' });
    }
    
    store.data.departments = store.data.departments.filter(d => d.id !== id);
    store.save();
    
    res.json({ message: 'Department deleted successfully' });
  } catch (error) {
    console.error('Error deleting department:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Transfer employee to another department
app.post('/api/employees/:id/transfer', (req, res) => {
  try {
    const employeeId = parseInt(req.params.id);
    const { department_id, new_reports_to } = req.body;
    
    const employeeIndex = store.data.employees.findIndex(e => e.id === employeeId);
    if (employeeIndex === -1) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    
    const department = store.data.departments.find(d => d.id === department_id);
    if (!department) {
      return res.status(404).json({ error: 'Department not found' });
    }
    
    const employee = store.data.employees[employeeIndex];
    const oldDeptId = employee.department_id;
    const oldReportsTo = employee.reports_to;
    
    // If employee was department head of old department, remove them as head
    // and reassign their subordinates in that dept to the upper-level manager
    const oldDept = store.data.departments.find(d => d.id === oldDeptId);
    if (oldDept && oldDept.head_id === employeeId) {
      oldDept.head_id = null;
      console.log(`[Transfer] Removed ${employee.first_name} ${employee.last_name} as head of ${oldDept.name}`);
      
      // Reassign subordinates in old dept to whoever this employee reported to
      const upperManager = employee.reports_to || null;
      store.data.employees.forEach((emp, idx) => {
        if (emp.reporting_manager_id === employeeId && emp.department_id === oldDeptId && emp.id !== employeeId) {
          store.data.employees[idx].reports_to = upperManager;
          store.data.employees[idx].reporting_manager_id = upperManager;
          console.log(`[Transfer] Reassigned ${emp.first_name} ${emp.last_name} to manager ${upperManager}`);
        }
      });
      
      // Demote user role from Manager to Employee if no longer head of any dept
      const stillHeadSomewhere = store.data.departments.some(d => d.head_id === employeeId);
      if (!stillHeadSomewhere) {
        const userIdx = store.data.users.findIndex(u => u.employee_id === employeeId);
        if (userIdx !== -1 && store.data.users[userIdx].role_id === 2) {
          store.data.users[userIdx].role_id = 3;
          console.log(`[Transfer] Demoted ${employee.first_name} to Employee role (no longer dept head)`);
        }
      }
    }
    
    // Update employee's department
    employee.department_id = department_id;
    employee.department_name = department.name;
    
    // Update reporting manager - SYNC BOTH FIELDS!
    let newManager = new_reports_to;
    if (new_reports_to !== undefined) {
      newManager = new_reports_to;
    } else if (department.head_id && department.head_id !== employeeId) {
      // Default to department head if no specific manager provided
      newManager = department.head_id;
    }
    
    // SAFETY: Never allow reports_to to become null for non-CEO employees
    // If no manager determined, default to the top-level executive
    if (!newManager) {
      const topPerson = store.data.employees.find(e => !e.reports_to && e.status !== 'inactive' && e.id !== employeeId);
      if (topPerson) {
        newManager = topPerson.id;
      }
    }

    // CRITICAL: Sync both reports_to and reporting_manager_id
    employee.reports_to = newManager;
    employee.reporting_manager_id = newManager;
    
    console.log(`[Transfer] ${employee.first_name} ${employee.last_name}: reports_to & reporting_manager_id -> ${newManager}`);
    
    store.data.employees[employeeIndex] = employee;
    store.save();
    
    // Add activity log
    const oldDeptForLog = store.data.departments.find(d => d.id === oldDeptId);
    const newManagerEmp = newManager ? store.data.employees.find(e => e.id === newManager) : null;
    const activity = {
      id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
      employee_id: employeeId,
      activity_type: 'department_transfer',
      description: `${employee.first_name} ${employee.last_name} transferred from ${oldDeptForLog?.name || 'Unknown'} to ${department.name}. Now reports to ${newManagerEmp ? `${newManagerEmp.first_name} ${newManagerEmp.last_name}` : 'Top Level'}`,
      status: 'success',
      created_at: new Date().toISOString()
    };
    store.data.activities.push(activity);
    store.save();
    
    res.json({ 
      message: 'Employee transferred successfully', 
      employee: {
        ...employee,
        department_name: department.name
      }
    });
  } catch (error) {
    console.error('Error transferring employee:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==================== LEAVE ENDPOINTS ====================

// Get leave requests
app.get('/api/leave-requests', (req, res) => {
  try {
    const { status, employee_id } = req.query;
    const data = store.data;
    
    let requests = data.leave_requests.map(lr => {
      const employee = data.employees.find(e => e.id === lr.employee_id);
      const leaveType = data.leave_types.find(lt => lt.id === lr.leave_type_id);
      
      return {
        ...lr,
        employee_name: employee ? `${employee.first_name} ${employee.last_name}` : null,
        leave_type_name: leaveType ? leaveType.name : null,
        attachment_url: lr.attachment_filename ? `/uploads/${lr.attachment_filename}` : null
      };
    });
    
    if (status) {
      requests = requests.filter(r => r.status === status);
    }
    
    if (employee_id) {
      requests = requests.filter(r => r.employee_id === parseInt(employee_id));
    }
    
    res.json(requests.sort((a, b) => new Date(b.applied_date) - new Date(a.applied_date)));
  } catch (error) {
    console.error('Error fetching leave requests:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Approve/Reject leave request
app.patch('/api/leave-requests/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { status, approved_by, comments } = req.body;
    
    const index = store.data.leave_requests.findIndex(lr => lr.id === id);
    if (index === -1) {
      return res.status(404).json({ error: 'Leave request not found' });
    }
    
    const request = store.data.leave_requests[index];
    const previousStatus = request.status;
    
    store.data.leave_requests[index].status = status;
    store.data.leave_requests[index].approved_by = approved_by || null;
    store.data.leave_requests[index].approved_date = new Date().toISOString().split('T')[0];
    store.data.leave_requests[index].comments = comments || null;
    
    // If approved, deduct from leave balance
    if (status === 'approved' && previousStatus !== 'approved') {
      const currentYear = new Date().getFullYear();
      const balanceIndex = store.data.leave_balances.findIndex(
        lb => lb.employee_id === request.employee_id && 
              lb.leave_type_id === request.leave_type_id && 
              lb.year === currentYear
      );
      
      if (balanceIndex !== -1) {
        store.data.leave_balances[balanceIndex].balance -= request.days;
        store.data.leave_balances[balanceIndex].used = (store.data.leave_balances[balanceIndex].used || 0) + request.days;
      }
    }
    
    // If rejected after being approved, restore balance
    if (status === 'rejected' && previousStatus === 'approved') {
      const currentYear = new Date().getFullYear();
      const balanceIndex = store.data.leave_balances.findIndex(
        lb => lb.employee_id === request.employee_id && 
              lb.leave_type_id === request.leave_type_id && 
              lb.year === currentYear
      );
      
      if (balanceIndex !== -1) {
        store.data.leave_balances[balanceIndex].balance += request.days;
        store.data.leave_balances[balanceIndex].used = Math.max(0, (store.data.leave_balances[balanceIndex].used || 0) - request.days);
      }
    }
    
    // Add activity
    const employee = store.data.employees.find(e => e.id === request.employee_id);
    
    const activity = {
      id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
      employee_id: request.employee_id,
      activity_type: `leave_${status}`,
      description: `${employee.first_name} ${employee.last_name}'s leave request was ${status}`,
      status: 'success',
      created_at: new Date().toISOString()
    };
    store.data.activities.push(activity);
    store.save();
    
    res.json({ message: `Leave request ${status} successfully` });
  } catch (error) {
    console.error('Error updating leave request:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get leave balances
app.get('/api/leave-balances/:employeeId', (req, res) => {
  try {
    const employeeId = parseInt(req.params.employeeId);
    const year = parseInt(req.query.year) || new Date().getFullYear();
    const data = store.data;
    
    const employee = data.employees.find(e => e.id === employeeId);
    const empGender = employee ? (employee.gender || '').toLowerCase() : '';
    const isFemale = empGender === 'female';
    const isMale = empGender === 'male';
    const maritalStatus = employee ? (employee.marital_status || '').toLowerCase() : '';
    const isEligibleForParentalLeave = ['married', 'widowed', 'divorced'].includes(maritalStatus);
    
    const balances = data.leave_balances
      .filter(lb => lb.employee_id === employeeId && lb.year === year)
      .map(lb => {
        const leaveType = data.leave_types.find(lt => lt.id === lb.leave_type_id);
        return {
          ...lb,
          leave_type_name: leaveType?.name,
          color: leaveType?.color,
          gender_restriction: leaveType?.gender_restriction || 'all'
        };
      })
      // Filter out leave types not eligible for this employee's gender and marital status
      .filter(lb => {
        const restriction = lb.gender_restriction;
        if (restriction === 'female_only') return isFemale && isEligibleForParentalLeave;
        if (restriction === 'male_only') return isMale && isEligibleForParentalLeave;
        return true;
      });
    
    res.json(balances);
  } catch (error) {
    console.error('Error fetching leave balances:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get leave types
app.get('/api/leave-types', (req, res) => {
  try {
    res.json(store.data.leave_types);
  } catch (error) {
    console.error('Error fetching leave types:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get eligible leave types for an employee (filters based on gender and marital status)
app.get('/api/leave-types/eligible/:employeeId', (req, res) => {
  try {
    const employeeId = parseInt(req.params.employeeId);
    const employee = store.data.employees.find(e => e.id === employeeId);
    
    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    
    const gender = (employee.gender || '').toLowerCase();
    const isFemale = gender === 'female';
    const isMale = gender === 'male';
    const maritalStatus = (employee ? (employee.marital_status || '') : '').toLowerCase();
    const isEligibleForParentalLeave = ['married', 'widowed', 'divorced'].includes(maritalStatus);
    
    const eligibleLeaveTypes = store.data.leave_types.filter(lt => {
      const restriction = lt.gender_restriction || 'all';
      
      // Use the gender_restriction field if explicitly set
      if (restriction === 'female_only') {
        return isFemale && isEligibleForParentalLeave;
      }
      if (restriction === 'male_only') {
        return isMale && isEligibleForParentalLeave;
      }
      
      // Fallback: name-based rules for legacy leave types without gender_restriction
      if (restriction === 'all') {
        const typeName = lt.name.toLowerCase();
        if (typeName.includes('maternity')) return isFemale && isEligibleForParentalLeave;
        if (typeName.includes('paternity') || typeName.includes('parental')) return isMale && isEligibleForParentalLeave;
      }
      
      return true;
    });
    
    res.json(eligibleLeaveTypes);
  } catch (error) {
    console.error('Error fetching eligible leave types:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Apply for leave
app.post('/api/leave-requests', upload.single('attachment'), (req, res) => {
  try {
    const employee_id = parseInt(req.body.employee_id);
    const leave_type_id = parseInt(req.body.leave_type_id);
    const { start_date, end_date, reason } = req.body;
    const half_day = req.body.half_day === 'true' || req.body.half_day === true;
    const half_day_type = req.body.half_day_type || 'first_half';
    
    // Validate employee exists
    const employee = store.data.employees.find(e => e.id === employee_id);
    if (!employee) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(404).json({ error: 'Employee not found' });
    }
    
    // Validate leave type
    const leaveType = store.data.leave_types.find(lt => lt.id === leave_type_id);
    if (!leaveType) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'Invalid leave type' });
    }
    
    // Gender restriction check using gender_restriction field
    const restriction = leaveType.gender_restriction || 'all';
    const empGender = (employee.gender || '').toLowerCase();
    const isFemaleEmp = empGender === 'female';
    const isMaleEmp = empGender === 'male';
    
    if (restriction === 'female_only' && !isFemaleEmp) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: `${leaveType.name} is only available for female employees` });
    }
    if (restriction === 'male_only' && !isMaleEmp) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: `${leaveType.name} is only available for male employees` });
    }
    
    // Legacy name-based fallback for leave types without explicit gender_restriction
    const leaveTypeName = leaveType.name.toLowerCase();
    if (restriction === 'all') {
      if (leaveTypeName.includes('maternity') && !isFemaleEmp) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: 'Maternity Leave is only available for female employees' });
      }
      if ((leaveTypeName.includes('paternity') || leaveTypeName.includes('parental')) && !isMaleEmp) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: `${leaveType.name} is only available for male employees` });
      }
    }
    
    // Calculate days (all calendar days, inclusive)
    const startD = new Date(start_date);
    const endD = new Date(end_date);
    const diffTime = endD.getTime() - startD.getTime();
    let days = Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1; // +1 for inclusive
    
    // Adjust for half day
    if (half_day && days === 1) {
      days = 0.5;
    }
    
    // Check max consecutive days restriction
    const maxConsecutive = leaveType.max_consecutive_days || 0;
    if (maxConsecutive > 0 && days > maxConsecutive) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({
        error: `${leaveType.name} is limited to ${maxConsecutive} consecutive day(s) per request. You requested ${days} day(s). Please split into separate requests.`
      });
    }
    
    // Check attachment requirement
    if (leaveType.requires_attachment && !req.file) {
      return res.status(400).json({
        error: `${leaveType.name} requires a supporting document (PDF, JPG or PNG). Please upload your certificate or medical document.`
      });
    }
    
    // Check available balance
    const currentYear = new Date().getFullYear();
    const balance = store.data.leave_balances.find(
      lb => lb.employee_id === employee_id && lb.leave_type_id === leave_type_id && lb.year === currentYear
    );
    
    if (!balance || balance.balance < days) {
      return res.status(400).json({ error: `Insufficient ${leaveType.name} balance. Available: ${balance?.balance || 0} days` });
    }
    
    // Create leave request
    const newRequest = {
      id: Math.max(...store.data.leave_requests.map(lr => lr.id), 0) + 1,
      employee_id,
      leave_type_id,
      start_date,
      end_date,
      days,
      half_day: half_day || false,
      half_day_type: half_day_type || null,
      reason,
      status: 'pending',
      applied_date: new Date().toISOString().split('T')[0],
      approved_by: null,
      approved_date: null,
      comments: null,
      attachment_filename: req.file ? req.file.filename : null,
      attachment_original_name: req.file ? req.file.originalname : null
    };
    
    store.data.leave_requests.push(newRequest);
    
    // Add activity
    const activity = {
      id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
      employee_id,
      activity_type: 'leave_applied',
      description: `${employee.first_name} ${employee.last_name} applied for ${days} day(s) of ${leaveType.name}`,
      status: 'success',
      created_at: new Date().toISOString()
    };
    store.data.activities.push(activity);
    
    store.save();
    
    res.status(201).json({ 
      message: 'Leave request submitted successfully', 
      leave_request: {
        ...newRequest,
        employee_name: `${employee.first_name} ${employee.last_name}`,
        leave_type_name: leaveType.name
      }
    });
  } catch (error) {
    console.error('Error applying for leave:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get leave summary (real-time monitoring)
app.get('/api/leave-summary', (req, res) => {
  try {
    const currentYear = new Date().getFullYear();
    const data = store.data;
    const { user_id, role_id } = req.query;
    
    // Get subordinate IDs if manager
    let visibleEmployeeIds = [];
    if (role_id === '1') {
      // Admin sees all
      visibleEmployeeIds = data.employees.map(e => e.id);
    } else if (role_id === '2' && user_id) {
      // Manager sees self and subordinates
      const subordinates = getAllSubordinates(parseInt(user_id), data.employees);
      const subordinateIds = subordinates.map(s => s.id);
      visibleEmployeeIds = [parseInt(user_id), ...subordinateIds];
    } else if (user_id) {
      // Employee sees only self
      visibleEmployeeIds = [parseInt(user_id)];
    } else {
      // Fallback to all
      visibleEmployeeIds = data.employees.map(e => e.id);
    }
    
    // Calculate total encashable value
    let totalEncashableValue = 0;
    let totalEncashableDays = 0;
    
    const encashableTypes = data.leave_types.filter(lt => lt.can_encash);
    
    encashableTypes.forEach(lt => {
      const typeBalancs = data.leave_balances.filter(
        lb => lb.leave_type_id === lt.id && lb.year === currentYear && visibleEmployeeIds.includes(lb.employee_id)
      );
      const totalBalance = typeBalancs.reduce((sum, lb) => sum + lb.balance, 0);
      const maxEncash = Math.min(totalBalance, (lt.max_encash_days || lt.days_per_year) * visibleEmployeeIds.length);
      totalEncashableDays += maxEncash;
      totalEncashableValue += maxEncash * lt.encash_rate;
    });
    
    // Leave usage by type
    const leaveUsageByType = data.leave_types.map(lt => {
      const approvedRequests = data.leave_requests.filter(
        lr => lr.leave_type_id === lt.id && lr.status === 'approved' && visibleEmployeeIds.includes(lr.employee_id)
      );
      const usedDays = approvedRequests.reduce((sum, lr) => sum + lr.days, 0);
      
      // Get current balances (already reflects used days since balance is reduced on approval)
      const currentBalances = data.leave_balances
        .filter(lb => lb.leave_type_id === lt.id && lb.year === currentYear && visibleEmployeeIds.includes(lb.employee_id))
        .reduce((sum, lb) => sum + lb.balance, 0);
      
      // Calculate original allocation based on days_per_year and number of employees with balances
      const employeesWithBalances = data.leave_balances
        .filter(lb => lb.leave_type_id === lt.id && lb.year === currentYear && visibleEmployeeIds.includes(lb.employee_id)).length;
      const originalAllocation = lt.days_per_year * employeesWithBalances;
      
      const pendingRequests = data.leave_requests.filter(
        lr => lr.leave_type_id === lt.id && lr.status === 'pending' && visibleEmployeeIds.includes(lr.employee_id)
      );
      const pendingDays = pendingRequests.reduce((sum, lr) => sum + lr.days, 0);
      
      // Available days is the current balance (already accounts for used days)
      const availableDays = currentBalances;
      
      return {
        id: lt.id,
        name: lt.name,
        color: lt.color,
        days_per_year: lt.days_per_year,
        can_encash: lt.can_encash,
        encash_rate: lt.encash_rate || 0,
        max_encash_days: lt.max_encash_days || 0,
        total_allocated: originalAllocation,
        used_days: usedDays,
        pending_days: pendingDays,
        available_days: availableDays,
        encashable_value: lt.can_encash ? availableDays * lt.encash_rate : 0
      };
    });
    
    // Employees on leave today (filtered by visibility)
    const today = new Date().toISOString().split('T')[0];
    const onLeaveToday = data.leave_requests.filter(lr => {
      return lr.status === 'approved' && lr.start_date <= today && lr.end_date >= today && visibleEmployeeIds.includes(lr.employee_id);
    }).map(lr => {
      const emp = data.employees.find(e => e.id === lr.employee_id);
      const lt = data.leave_types.find(l => l.id === lr.leave_type_id);
      return {
        employee_id: lr.employee_id,
        employee_name: emp ? `${emp.first_name} ${emp.last_name}` : 'Unknown',
        leave_type: lt?.name || 'Unknown',
        end_date: lr.end_date
      };
    });
    
    // Upcoming leaves (next 7 days) - filtered by visibility
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const nextWeekStr = nextWeek.toISOString().split('T')[0];
    
    const upcomingLeaves = data.leave_requests.filter(lr => {
      return lr.status === 'approved' && lr.start_date > today && lr.start_date <= nextWeekStr && visibleEmployeeIds.includes(lr.employee_id);
    }).map(lr => {
      const emp = data.employees.find(e => e.id === lr.employee_id);
      const lt = data.leave_types.find(l => l.id === lr.leave_type_id);
      return {
        employee_id: lr.employee_id,
        employee_name: emp ? `${emp.first_name} ${emp.last_name}` : 'Unknown',
        leave_type: lt?.name || 'Unknown',
        start_date: lr.start_date,
        end_date: lr.end_date,
        days: lr.days
      };
    });
    
    // Pending requests count (filtered by visibility)
    const pendingCount = data.leave_requests.filter(
      lr => lr.status === 'pending' && visibleEmployeeIds.includes(lr.employee_id)
    ).length;
    
    res.json({
      total_encashable_value: totalEncashableValue,
      total_encashable_days: totalEncashableDays,
      leave_usage_by_type: leaveUsageByType,
      on_leave_today: onLeaveToday,
      upcoming_leaves: upcomingLeaves,
      pending_requests_count: pendingCount
    });
  } catch (error) {
    console.error('Error fetching leave summary:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update leave balance after approval
app.patch('/api/leave-balances/deduct', (req, res) => {
  try {
    const { employee_id, leave_type_id, days } = req.body;
    const currentYear = new Date().getFullYear();
    
    const balanceIndex = store.data.leave_balances.findIndex(
      lb => lb.employee_id === employee_id && lb.leave_type_id === leave_type_id && lb.year === currentYear
    );
    
    if (balanceIndex === -1) {
      return res.status(404).json({ error: 'Leave balance not found' });
    }
    
    store.data.leave_balances[balanceIndex].balance -= days;
    store.save();
    
    res.json({ message: 'Leave balance updated', balance: store.data.leave_balances[balanceIndex] });
  } catch (error) {
    console.error('Error updating leave balance:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==================== ATTENDANCE ENDPOINTS ====================

// Check in
app.post('/api/attendance/check-in', (req, res) => {
  try {
    const { employee_id, location } = req.body;
    const today = new Date().toISOString().split('T')[0];
    const now = new Date().toTimeString().split(' ')[0].substring(0, 5);
    
    const existing = store.data.attendance.find(a => a.employee_id === employee_id && a.date === today);
    
    if (existing && existing.check_in) {
      return res.status(400).json({ error: 'Already checked in today' });
    }
    
    if (existing) {
      existing.check_in = now;
      existing.status = 'present';
      existing.location = location || 'Office';
    } else {
      const newId = Math.max(...store.data.attendance.map(a => a.id), 0) + 1;
      store.data.attendance.push({
        id: newId,
        employee_id,
        date: today,
        check_in: now,
        check_out: null,
        status: 'present',
        location: location || 'Office'
      });
    }
    
    // Add activity
    const employee = store.data.employees.find(e => e.id === employee_id);
    const activity = {
      id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
      employee_id,
      activity_type: 'check_in',
      description: `${employee.first_name} ${employee.last_name} checked in at ${location || 'Office'}`,
      status: 'success',
      created_at: new Date().toISOString()
    };
    store.data.activities.push(activity);
    store.save();
    
    res.json({ message: 'Checked in successfully', time: now });
  } catch (error) {
    console.error('Error checking in:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Check out
app.post('/api/attendance/check-out', (req, res) => {
  try {
    const { employee_id } = req.body;
    const today = new Date().toISOString().split('T')[0];
    const now = new Date().toTimeString().split(' ')[0].substring(0, 5);
    
    const existing = store.data.attendance.find(a => a.employee_id === employee_id && a.date === today);
    
    if (!existing || !existing.check_in) {
      return res.status(400).json({ error: 'Not checked in today' });
    }
    
    if (existing.check_out) {
      return res.status(400).json({ error: 'Already checked out today' });
    }
    
    existing.check_out = now;
    
    // Add activity
    const employee = store.data.employees.find(e => e.id === employee_id);
    const activity = {
      id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
      employee_id,
      activity_type: 'check_out',
      description: `${employee.first_name} ${employee.last_name} checked out`,
      status: 'success',
      created_at: new Date().toISOString()
    };
    store.data.activities.push(activity);
    store.save();
    
    res.json({ message: 'Checked out successfully', time: now });
  } catch (error) {
    console.error('Error checking out:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==================== USER MANAGEMENT ====================

// Get all users with employee and role details
app.get('/api/users', (req, res) => {
  try {
    const data = store.data;
    const users = data.users.map(user => {
      const employee = data.employees.find(e => e.id === user.employee_id);
      const role = data.roles.find(r => r.id === user.role_id);
      const department = employee ? data.departments.find(d => d.id === employee.department_id) : null;
      
      // Calculate dynamic status based on approved leaves
      const dynamicStatus = employee 
        ? getDynamicStatus(employee.id, employee.status, data.leave_requests) 
        : user.status;
      const leaveInfo = dynamicStatus === 'onleave' && employee
        ? getLeaveInfo(employee.id, data.leave_requests, data.leave_types)
        : null;
      
      return {
        ...user,
        status: dynamicStatus,
        leave_info: leaveInfo,
        employee_name: employee ? `${employee.first_name} ${employee.last_name}` : 'Unknown',
        employee_role: employee ? employee.role : 'Unknown',
        avatar_color: employee ? employee.avatar_color : 'gray',
        role_name: role ? role.name : 'Unknown',
        department_name: department ? department.name : 'Unknown'
      };
    });
    res.json(users);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user stats
app.get('/api/users/stats', (req, res) => {
  const data = store.data;
  // Calculate stats using dynamic status from approved leaves
  const usersWithDynamicStatus = data.users.map(user => {
    const employee = data.employees.find(e => e.id === user.employee_id);
    return {
      ...user,
      status: employee 
        ? getDynamicStatus(employee.id, employee.status, data.leave_requests) 
        : user.status
    };
  });
  const roles = data.roles;
  res.json({
    total: usersWithDynamicStatus.length,
    active: usersWithDynamicStatus.filter(u => u.status === 'active').length,
    inactive: usersWithDynamicStatus.filter(u => u.status === 'inactive').length,
    onleave: usersWithDynamicStatus.filter(u => u.status === 'onleave').length,
    admins: usersWithDynamicStatus.filter(u => u.role_id === 1).length,
    managers: usersWithDynamicStatus.filter(u => u.role_id === 2).length,
    totalRoles: roles.length
  });
});

// Create new user
app.post('/api/users', (req, res) => {
  try {
    const { employee_id, username, email, role_id, status } = req.body;
    
    // Check if user already exists for this employee
    const existingUser = store.data.users.find(u => u.employee_id === employee_id);
    if (existingUser) {
      return res.status(400).json({ error: 'User already exists for this employee' });
    }
    
    const newId = Math.max(...store.data.users.map(u => u.id), 0) + 1;
    const newUser = {
      id: newId,
      employee_id,
      username,
      email,
      role_id,
      status: status || 'active',
      last_login: null,
      created_at: new Date().toISOString().split('T')[0]
    };
    
    store.data.users.push(newUser);
    store.save();
    
    res.status(201).json(newUser);
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update user
app.put('/api/users/:id', (req, res) => {
  try {
    const { id } = req.params;
    const index = store.data.users.findIndex(u => u.id === parseInt(id));
    
    if (index === -1) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    const currentUser = store.data.users[index];
    const updatedData = { ...currentUser, ...req.body };
    
    // ROLE CHANGE VALIDATION
    if (req.body.role_id !== undefined && req.body.role_id !== currentUser.role_id) {
      const newRoleId = parseInt(req.body.role_id);
      const employeeId = currentUser.employee_id;
      
      // Check if user is a department head
      const isDepartmentHead = store.data.departments.some(d => d.head_id === employeeId);
      
      // Check if user is top-level executive
      const employee = store.data.employees.find(e => e.id === employeeId);
      const isTopLevel = employee && !employee.reports_to;
      
      // Rule 1: Department heads must be Manager (role_id: 2) or Admin (role_id: 1)
      if (isDepartmentHead && newRoleId === 3) {
        return res.status(400).json({ 
          error: 'Cannot demote a department head to Employee. Remove them as department head first.',
          rule: 'Department heads must have Manager or Admin role.'
        });
      }
      
      // Rule 2: Non-department heads (and non-top-level) cannot be promoted to Manager manually
      if (!isDepartmentHead && !isTopLevel && currentUser.role_id === 3 && newRoleId === 2) {
        return res.status(400).json({ 
          error: 'Cannot promote to Manager directly. Make this person a department head first.',
          rule: 'Manager role is reserved for department heads.'
        });
      }
      
      // Rule 3: Top-level executives can be Admin or Manager only
      if (isTopLevel && newRoleId === 3) {
        return res.status(400).json({ 
          error: 'Top-level executives cannot be set as Employee.',
          rule: 'Top-level executives must have Admin or Manager role.'
        });
      }
      
      // Log role change
      const oldRoleName = store.data.roles.find(r => r.id === currentUser.role_id)?.name || 'Unknown';
      const newRoleName = store.data.roles.find(r => r.id === newRoleId)?.name || 'Unknown';
      console.log(`[Role Change] User ${currentUser.username}: ${oldRoleName} -> ${newRoleName}`);
      
      // Add activity
      const activity = {
        id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
        employee_id: employeeId,
        activity_type: 'role_change',
        description: `Role changed from ${oldRoleName} to ${newRoleName}`,
        status: 'success',
        created_at: new Date().toISOString()
      };
      store.data.activities.push(activity);
    }
    
    store.data.users[index] = updatedData;
    
    // Sync user status with linked employee
    if (req.body.status) {
      const employeeId = store.data.users[index].employee_id;
      const employeeIndex = store.data.employees.findIndex(e => e.id === employeeId);
      if (employeeIndex !== -1) {
        store.data.employees[employeeIndex].status = req.body.status;
      }
    }
    
    store.save();
    
    res.json(store.data.users[index]);
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete user
app.delete('/api/users/:id', (req, res) => {
  try {
    const { id } = req.params;
    const index = store.data.users.findIndex(u => u.id === parseInt(id));
    
    if (index === -1) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    store.data.users.splice(index, 1);
    store.save();
    
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==================== ROLES MANAGEMENT ====================

// Get all roles
app.get('/api/roles', (req, res) => {
  try {
    const roles = store.data.roles.map(role => {
      const userCount = store.data.users.filter(u => u.role_id === role.id).length;
      return { ...role, user_count: userCount };
    });
    res.json(roles);
  } catch (error) {
    console.error('Error fetching roles:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new role
app.post('/api/roles', (req, res) => {
  try {
    const { name, description, permissions } = req.body;
    
    const newId = Math.max(...store.data.roles.map(r => r.id), 0) + 1;
    const newRole = {
      id: newId,
      name,
      description,
      permissions: permissions || []
    };
    
    store.data.roles.push(newRole);
    store.save();
    
    res.status(201).json(newRole);
  } catch (error) {
    console.error('Error creating role:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update role
app.put('/api/roles/:id', (req, res) => {
  try {
    const { id } = req.params;
    const index = store.data.roles.findIndex(r => r.id === parseInt(id));
    
    if (index === -1) {
      return res.status(404).json({ error: 'Role not found' });
    }
    
    store.data.roles[index] = { ...store.data.roles[index], ...req.body };
    store.save();
    
    res.json(store.data.roles[index]);
  } catch (error) {
    console.error('Error updating role:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete role
app.delete('/api/roles/:id', (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if role is in use
    const usersWithRole = store.data.users.filter(u => u.role_id === parseInt(id));
    if (usersWithRole.length > 0) {
      return res.status(400).json({ error: 'Cannot delete role that is assigned to users' });
    }
    
    const index = store.data.roles.findIndex(r => r.id === parseInt(id));
    if (index === -1) {
      return res.status(404).json({ error: 'Role not found' });
    }
    
    store.data.roles.splice(index, 1);
    store.save();
    
    res.json({ message: 'Role deleted successfully' });
  } catch (error) {
    console.error('Error deleting role:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==================== SYSTEM SETTINGS ====================

app.get('/api/settings', (req, res) => {
  res.json(store.data.system_settings);
});

app.patch('/api/settings', (req, res) => {
  store.data.system_settings = { ...store.data.system_settings, ...req.body };
  store.save();
  res.json({ message: 'Settings updated successfully', data: store.data.system_settings });
});

app.get('/api/settings/working-hours', (req, res) => {
  res.json(store.data.working_hours);
});

app.patch('/api/settings/working-hours/:day', (req, res) => {
  const { day } = req.params;
  const { is_enabled, start_time, end_time } = req.body;
  
  const index = store.data.working_hours.findIndex(wh => wh.day_of_week === day);
  if (index !== -1) {
    const oldHours = { ...store.data.working_hours[index] };
    store.data.working_hours[index] = { ...store.data.working_hours[index], is_enabled, start_time, end_time };
    
    // Log activity
    const activity = {
      id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
      employee_id: null,
      activity_type: 'policy_change',
      description: `Working hours for ${day} updated: ${is_enabled ? `${start_time} - ${end_time}` : 'Disabled'}`,
      status: 'info',
      created_at: new Date().toISOString()
    };
    store.data.activities.push(activity);
    
    store.save();
  }
  
  res.json({ message: 'Working hours updated successfully' });
});

app.put('/api/settings/working-hours', (req, res) => {
  try {
    store.data.working_hours = req.body;
    
    // Log activity
    const activity = {
      id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
      employee_id: null,
      activity_type: 'policy_change',
      description: 'Company working hours schedule was updated',
      status: 'info',
      created_at: new Date().toISOString()
    };
    store.data.activities.push(activity);
    
    store.save();
    res.json({ message: 'Working hours updated successfully', data: store.data.working_hours });
  } catch (error) {
    console.error('Error updating working hours:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Leave policies (Leave Types CRUD)
app.get('/api/settings/leave-types', (req, res) => {
  res.json(store.data.leave_types);
});

app.post('/api/settings/leave-types', (req, res) => {
  try {
    const newId = Math.max(...store.data.leave_types.map(lt => lt.id), 0) + 1;
    const newLeaveType = { id: newId, ...req.body };
    store.data.leave_types.push(newLeaveType);
    
    // AUTO-CREATE leave balances for eligible employees only
    const currentYear = new Date().getFullYear();
    const restriction = newLeaveType.gender_restriction || 'all';
    let eligibleEmployees = store.data.employees.filter(e => e.status !== 'inactive');
    
    // Filter employees by gender restriction
    if (restriction === 'female_only') {
      eligibleEmployees = eligibleEmployees.filter(e => (e.gender || '').toLowerCase() === 'female');
    } else if (restriction === 'male_only') {
      eligibleEmployees = eligibleEmployees.filter(e => (e.gender || '').toLowerCase() === 'male');
    }
    
    const maxBalanceId = Math.max(...store.data.leave_balances.map(lb => lb.id), 0);
    
    eligibleEmployees.forEach((emp, index) => {
      const newBalance = {
        id: maxBalanceId + index + 1,
        employee_id: emp.id,
        leave_type_id: newId,
        balance: newLeaveType.days_per_year || 0,
        year: currentYear
      };
      store.data.leave_balances.push(newBalance);
    });
    
    // Log activity
    const activity = {
      id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
      employee_id: null,
      activity_type: 'policy_change',
      description: `New leave policy "${newLeaveType.name}" (${newLeaveType.days_per_year} days) added for all employees`,
      status: 'info',
      created_at: new Date().toISOString()
    };
    store.data.activities.push(activity);
    
    store.save();
    res.status(201).json(newLeaveType);
  } catch (error) {
    console.error('Error creating leave type:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.put('/api/settings/leave-types/:id', (req, res) => {
  try {
    const { id } = req.params;
    const leaveTypeId = parseInt(id);
    const index = store.data.leave_types.findIndex(lt => lt.id === leaveTypeId);
    if (index === -1) {
      return res.status(404).json({ error: 'Leave type not found' });
    }
    
    const oldLeaveType = { ...store.data.leave_types[index] };
    store.data.leave_types[index] = { ...store.data.leave_types[index], ...req.body };
    const updatedLeaveType = store.data.leave_types[index];
    
    // If days_per_year changed, UPDATE ALL employee balances for this leave type
    if (req.body.days_per_year !== undefined && oldLeaveType.days_per_year !== req.body.days_per_year) {
      const difference = req.body.days_per_year - oldLeaveType.days_per_year;
      const currentYear = new Date().getFullYear();
      
      store.data.leave_balances.forEach(lb => {
        if (lb.leave_type_id === leaveTypeId && lb.year === currentYear) {
          // Adjust balance by the difference (increase or decrease)
          lb.balance = Math.max(0, lb.balance + difference);
        }
      });
      
      // Log activity
      const activity = {
        id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
        employee_id: null,
        activity_type: 'policy_change',
        description: `Leave policy "${updatedLeaveType.name}" changed from ${oldLeaveType.days_per_year} to ${req.body.days_per_year} days for all employees`,
        status: 'info',
        created_at: new Date().toISOString()
      };
      store.data.activities.push(activity);
    }
    
    store.save();
    res.json(store.data.leave_types[index]);
  } catch (error) {
    console.error('Error updating leave type:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.delete('/api/settings/leave-types/:id', (req, res) => {
  try {
    const { id } = req.params;
    const leaveTypeId = parseInt(id);
    const index = store.data.leave_types.findIndex(lt => lt.id === leaveTypeId);
    if (index === -1) {
      return res.status(404).json({ error: 'Leave type not found' });
    }
    
    const deletedLeaveType = store.data.leave_types[index];
    
    // REMOVE ALL leave balances for this leave type
    store.data.leave_balances = store.data.leave_balances.filter(
      lb => lb.leave_type_id !== leaveTypeId
    );
    
    // REMOVE/REJECT any pending leave requests for this leave type
    store.data.leave_requests.forEach(lr => {
      if (lr.leave_type_id === leaveTypeId && lr.status === 'pending') {
        lr.status = 'rejected';
        lr.rejection_reason = 'Leave type no longer available';
      }
    });
    
    // Log activity
    const activity = {
      id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
      employee_id: null,
      activity_type: 'policy_change',
      description: `Leave policy "${deletedLeaveType.name}" was removed from the organization`,
      status: 'warning',
      created_at: new Date().toISOString()
    };
    store.data.activities.push(activity);
    
    store.data.leave_types.splice(index, 1);
    store.save();
    res.json({ message: 'Leave type deleted successfully' });
  } catch (error) {
    console.error('Error deleting leave type:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Payroll settings
app.get('/api/settings/payroll', (req, res) => {
  res.json(store.data.payroll_settings || {});
});

app.patch('/api/settings/payroll', (req, res) => {
  try {
    const oldSettings = { ...store.data.payroll_settings };
    store.data.payroll_settings = { ...store.data.payroll_settings, ...req.body };
    
    // Log changes as activities
    const changes = [];
    if (req.body.pay_cycle && oldSettings.pay_cycle !== req.body.pay_cycle) {
      changes.push(`Pay cycle changed to ${req.body.pay_cycle}`);
    }
    if (req.body.tax_rate !== undefined && oldSettings.tax_rate !== req.body.tax_rate) {
      changes.push(`Tax rate changed to ${req.body.tax_rate}%`);
    }
    if (req.body.pf_rate !== undefined && oldSettings.pf_rate !== req.body.pf_rate) {
      changes.push(`PF rate changed to ${req.body.pf_rate}%`);
    }
    
    if (changes.length > 0) {
      const activity = {
        id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
        employee_id: null,
        activity_type: 'policy_change',
        description: `Payroll settings updated: ${changes.join(', ')}`,
        status: 'info',
        created_at: new Date().toISOString()
      };
      store.data.activities.push(activity);
    }
    
    store.save();
    res.json({ message: 'Payroll settings updated successfully', data: store.data.payroll_settings });
  } catch (error) {
    console.error('Error updating payroll settings:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Notification settings
app.get('/api/settings/notifications', (req, res) => {
  res.json(store.data.notification_settings || {});
});

app.patch('/api/settings/notifications', (req, res) => {
  try {
    store.data.notification_settings = { ...store.data.notification_settings, ...req.body };
    
    // Log activity
    const activity = {
      id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
      employee_id: null,
      activity_type: 'policy_change',
      description: 'Organization notification settings were updated',
      status: 'info',
      created_at: new Date().toISOString()
    };
    store.data.activities.push(activity);
    
    store.save();
    res.json({ message: 'Notification settings updated successfully', data: store.data.notification_settings });
  } catch (error) {
    console.error('Error updating notification settings:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Security settings
app.get('/api/settings/security', (req, res) => {
  const settings = store.data.security_settings || {
    password_min_length: 8,
    password_require_uppercase: true,
    password_require_numbers: true,
    password_require_special: false,
    password_require_lowercase: true,
    session_timeout: 480,
    two_factor_enabled: false,
    login_attempts_limit: 5,
    lockout_duration: 30,
    password_max_age: 90,
    password_history: 3,
    single_sign_on: false,
    ip_whitelist_enabled: false,
    ip_whitelist: ''
  };
  
  // Return with camelCase keys for frontend compatibility
  res.json({
    minPasswordLength: settings.password_min_length || settings.minPasswordLength || 8,
    requireUppercase: settings.password_require_uppercase !== undefined ? settings.password_require_uppercase : (settings.requireUppercase !== undefined ? settings.requireUppercase : true),
    requireLowercase: settings.password_require_lowercase !== undefined ? settings.password_require_lowercase : (settings.requireLowercase !== undefined ? settings.requireLowercase : true),
    requireNumbers: settings.password_require_numbers !== undefined ? settings.password_require_numbers : (settings.requireNumbers !== undefined ? settings.requireNumbers : true),
    requireSpecialChars: settings.password_require_special !== undefined ? settings.password_require_special : (settings.requireSpecialChars !== undefined ? settings.requireSpecialChars : false),
    sessionTimeout: settings.session_timeout || settings.sessionTimeout || 480,
    twoFactorAuth: settings.two_factor_enabled !== undefined ? settings.two_factor_enabled : (settings.twoFactorAuth !== undefined ? settings.twoFactorAuth : false),
    maxLoginAttempts: settings.login_attempts_limit || settings.maxLoginAttempts || 5,
    lockoutDuration: settings.lockout_duration || settings.lockoutDuration || 30,
    passwordMaxAge: settings.password_max_age || settings.passwordMaxAge || 90,
    passwordHistory: settings.password_history || settings.passwordHistory || 3,
    singleSignOn: settings.single_sign_on !== undefined ? settings.single_sign_on : (settings.singleSignOn !== undefined ? settings.singleSignOn : false),
    ipWhitelistEnabled: settings.ip_whitelist_enabled !== undefined ? settings.ip_whitelist_enabled : (settings.ipWhitelistEnabled !== undefined ? settings.ipWhitelistEnabled : false),
    ipWhitelist: settings.ip_whitelist || settings.ipWhitelist || ''
  });
});

app.patch('/api/settings/security', (req, res) => {
  try {
    const oldSettings = { ...store.data.security_settings };
    
    // Transform camelCase to snake_case for storage
    const updateData = {
      password_min_length: req.body.minPasswordLength || req.body.password_min_length,
      password_require_uppercase: req.body.requireUppercase !== undefined ? req.body.requireUppercase : req.body.password_require_uppercase,
      password_require_lowercase: req.body.requireLowercase !== undefined ? req.body.requireLowercase : req.body.password_require_lowercase,
      password_require_numbers: req.body.requireNumbers !== undefined ? req.body.requireNumbers : req.body.password_require_numbers,
      password_require_special: req.body.requireSpecialChars !== undefined ? req.body.requireSpecialChars : req.body.password_require_special,
      session_timeout: req.body.sessionTimeout || req.body.session_timeout,
      two_factor_enabled: req.body.twoFactorAuth !== undefined ? req.body.twoFactorAuth : req.body.two_factor_enabled,
      login_attempts_limit: req.body.maxLoginAttempts || req.body.login_attempts_limit,
      lockout_duration: req.body.lockoutDuration || req.body.lockout_duration,
      password_max_age: req.body.passwordMaxAge || req.body.password_max_age,
      password_history: req.body.passwordHistory || req.body.password_history,
      single_sign_on: req.body.singleSignOn !== undefined ? req.body.singleSignOn : req.body.single_sign_on,
      ip_whitelist_enabled: req.body.ipWhitelistEnabled !== undefined ? req.body.ipWhitelistEnabled : req.body.ip_whitelist_enabled,
      ip_whitelist: req.body.ipWhitelist || req.body.ip_whitelist
    };
    
    // Remove undefined values
    Object.keys(updateData).forEach(key => {
      if (updateData[key] === undefined) delete updateData[key];
    });
    
    store.data.security_settings = { ...store.data.security_settings, ...updateData };
    
    // Log changes
    const changes = [];
    if (updateData.password_min_length !== undefined && oldSettings.password_min_length !== updateData.password_min_length) {
      changes.push(`Password minimum length changed to ${updateData.password_min_length}`);
    }
    if (updateData.two_factor_enabled !== undefined && oldSettings.two_factor_enabled !== updateData.two_factor_enabled) {
      changes.push(`Two-factor authentication ${updateData.two_factor_enabled ? 'enabled' : 'disabled'}`);
    }
    if (updateData.session_timeout !== undefined && oldSettings.session_timeout !== updateData.session_timeout) {
      changes.push(`Session timeout changed to ${updateData.session_timeout} minutes`);
    }
    
    if (changes.length > 0) {
      const activity = {
        id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
        employee_id: null,
        activity_type: 'security_update',
        description: `Security settings updated: ${changes.join(', ')}`,
        status: 'warning',
        created_at: new Date().toISOString()
      };
      store.data.activities.push(activity);
    }
    
    store.save();
    res.json({ message: 'Security settings updated successfully', data: store.data.security_settings });
  } catch (error) {
    console.error('Error updating security settings:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==================== ATTENDANCE SUMMARY ====================

app.get('/api/attendance/summary', (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const attendance = store.data.attendance.filter(a => a.date === today);
    const employees = store.data.employees.filter(e => e.status === 'active');
    
    const summary = employees.map(emp => {
      const att = attendance.find(a => a.employee_id === emp.id);
      return {
        employee_id: emp.id,
        employee_name: `${emp.first_name} ${emp.last_name}`,
        department: store.data.departments.find(d => d.id === emp.department_id)?.name || 'Unknown',
        avatar_color: emp.avatar_color,
        status: att ? att.status : 'absent',
        check_in: att ? att.check_in : null,
        check_out: att ? att.check_out : null,
        location: att ? att.location : null
      };
    });
    
    res.json({
      date: today,
      total: employees.length,
      present: summary.filter(s => s.status === 'present').length,
      absent: summary.filter(s => s.status === 'absent').length,
      on_leave: summary.filter(s => s.status === 'leave').length,
      employees: summary
    });
  } catch (error) {
    console.error('Error fetching attendance summary:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==================== PENDING APPROVALS ====================

app.get('/api/pending-approvals', (req, res) => {
  try {
    const { user_id, role_id } = req.query;
    const roleId = parseInt(role_id) || 0;
    const userId = parseInt(user_id) || 0;
    const data = store.data;

    let pendingLeaveRequests = data.leave_requests.filter(lr => lr.status === 'pending');

    // Role-based filtering:
    // Admin (1) → sees all pending approvals
    // Manager (2) → sees only pending leaves from their subordinates
    // Employee (3) → not a manager, sees nothing
    if (roleId === 2 && userId) {
      const subordinates = getAllSubordinates(userId, data.employees);
      const subordinateIds = subordinates.map(s => s.id);
      pendingLeaveRequests = pendingLeaveRequests.filter(lr => subordinateIds.includes(lr.employee_id));
    } else if (roleId === 3) {
      pendingLeaveRequests = [];
    }

    const result = pendingLeaveRequests.map(lr => {
        const employee = data.employees.find(e => e.id === lr.employee_id);
        const leaveType = data.leave_types.find(lt => lt.id === lr.leave_type_id);
        return {
          ...lr,
          type: 'leave',
          employee_name: employee ? `${employee.first_name} ${employee.last_name}` : 'Unknown',
          avatar_color: employee ? employee.avatar_color : 'gray',
          leave_type_name: leaveType ? leaveType.name : 'Unknown'
        };
      });
    
    res.json(result);
  } catch (error) {
    console.error('Error fetching pending approvals:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==================== POSITIONS ENDPOINTS ====================

// Get full organization structure (hierarchical)
app.get('/api/organization/structure', (req, res) => {
  try {
    const data = store.data;
    const departments = data.departments;
    
    // Calculate dynamic status for all employees
    const employees = data.employees.map(emp => ({
      ...emp,
      status: getDynamicStatus(emp.id, emp.status, data.leave_requests),
      leave_info: getDynamicStatus(emp.id, emp.status, data.leave_requests) === 'onleave' 
        ? getLeaveInfo(emp.id, data.leave_requests, data.leave_types)
        : null
    }));
    
    // Find top-level executives (those who report to no one) - include both active and onleave
    const topLevelIds = new Set(
      employees
        .filter(e => !e.reports_to && e.status !== 'inactive')
        .map(e => e.id)
    );
    
    const topLevel = employees
      .filter(e => !e.reports_to && e.status !== 'inactive')
      .map(e => {
        const dept = departments.find(d => d.id === e.department_id);
        return {
          id: e.id,
          name: `${e.first_name} ${e.last_name}`,
          role: e.role,
          department: dept?.name || null,
          avatar_color: e.avatar_color,
          status: e.status,
          leave_info: e.leave_info
        };
      });
    
    // Build hierarchy tree recursively - include both active and onleave
    const buildHierarchy = (managerId) => {
      return employees
        .filter(e => e.reports_to === managerId && e.status !== 'inactive')
        .map(e => {
          const dept = departments.find(d => d.id === e.department_id);
          return {
            id: e.id,
            name: `${e.first_name} ${e.last_name}`,
            role: e.role,
            department: dept?.name || null,
            avatar_color: e.avatar_color,
            status: e.status,
            leave_info: e.leave_info,
            directReports: buildHierarchy(e.id)
          };
        });
    };
    
    // Get complete hierarchy starting from top level
    const hierarchy = topLevel.map(leader => ({
      ...leader,
      directReports: buildHierarchy(leader.id)
    }));
    
    // Get department-wise breakdown
    const departmentStructure = departments.map(dept => {
      // Get employees in this department, EXCLUDING top-level executives
      // Include both 'active' and 'onleave' employees (exclude only 'inactive')
      const deptEmployees = employees.filter(e => 
        e.department_id === dept.id && 
        e.status !== 'inactive' && 
        !topLevelIds.has(e.id)  // Exclude top-level from department lists
      );
      
      // Use the stored department head_id
      let head = null;
      if (dept.head_id) {
        const headEmployee = employees.find(e => e.id === dept.head_id && e.status !== 'inactive');
        // Only show as head if they are not a top-level executive
        if (headEmployee && !topLevelIds.has(headEmployee.id)) {
          head = {
            id: headEmployee.id,
            name: `${headEmployee.first_name} ${headEmployee.last_name}`,
            role: headEmployee.role,
            avatar_color: headEmployee.avatar_color,
            status: headEmployee.status,
            leave_info: headEmployee.leave_info
          };
        }
      }
      
      return {
        id: dept.id,
        name: dept.name,
        description: dept.description,
        head_id: dept.head_id,
        head: head,
        employees: deptEmployees.map(e => ({
          id: e.id,
          name: `${e.first_name} ${e.last_name}`,
          role: e.role,
          avatar_color: e.avatar_color,
          reports_to: e.reports_to,
          status: e.status,
          leave_info: e.leave_info
        })),
        employeeCount: deptEmployees.length
      };
    });
    
    // Calculate active count with dynamic status
    const activeCount = employees.filter(e => e.status === 'active').length;
    
    res.json({
      topLevel,
      hierarchy,
      departments: departmentStructure,
      totalEmployees: activeCount
    });
  } catch (error) {
    console.error('Error fetching organization structure:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all positions (for dropdown)
app.get('/api/positions', (req, res) => {
  try {
    const { department } = req.query;
    let positions = store.data.positions || [];
    
    if (department) {
      positions = positions.filter(p => !p.department || p.department === department);
    }
    
    // Sort by level (hierarchy)
    positions = positions.sort((a, b) => a.level - b.level);
    
    res.json(positions);
  } catch (error) {
    console.error('Error fetching positions:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get reporting manager info for a department (who should an employee report to)
app.get('/api/departments/reporting-info/:departmentName', (req, res) => {
  try {
    const deptName = decodeURIComponent(req.params.departmentName);
    const excludeId = req.query.exclude_id ? parseInt(req.query.exclude_id) : null;
    const data = store.data;
    
    const dept = data.departments.find(d => d.name.toLowerCase() === deptName.toLowerCase());
    if (!dept) {
      return res.status(404).json({ error: 'Department not found' });
    }
    
    // Find the CEO / top-level person (no reports_to, active)
    const topLevel = data.employees.find(e => !e.reports_to && e.status !== 'inactive');
    
    if (dept.head_id && dept.head_id !== excludeId) {
      // Department has a head - report to that head
      const head = data.employees.find(e => e.id === dept.head_id);
      if (head) {
        return res.json({
          reporting_manager_id: head.id,
          reporting_manager_name: `${head.first_name} ${head.last_name}`,
          reporting_manager_role: head.role,
          department_has_head: true,
          head_name: `${head.first_name} ${head.last_name}`
        });
      }
    }
    
    // No department head - fall back to CEO/top-level
    if (topLevel) {
      return res.json({
        reporting_manager_id: topLevel.id,
        reporting_manager_name: `${topLevel.first_name} ${topLevel.last_name}`,
        reporting_manager_role: topLevel.role,
        department_has_head: false,
        head_name: null
      });
    }
    
    res.json({ reporting_manager_id: null, department_has_head: false, head_name: null });
  } catch (error) {
    console.error('Error fetching reporting info:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Validate hierarchy role assignment
app.get('/api/hierarchy/validate', (req, res) => {
  try {
    const { role, department, exclude_id } = req.query;
    const excludeId = exclude_id ? parseInt(exclude_id) : null;
    const data = store.data;
    
    if (role === 'top_hierarchy') {
      // Check if someone is already the top-level person (no reports_to, active)
      const existing = data.employees.find(e => 
        !e.reports_to && e.status !== 'inactive' && e.id !== excludeId
      );
      if (existing) {
        return res.json({
          valid: false,
          conflict: true,
          message: `${existing.first_name} ${existing.last_name} (${existing.role}) is already the top-level hierarchy. Change their hierarchy role first before assigning a new one.`
        });
      }
      return res.json({ valid: true, conflict: false });
    }
    
    if (role === 'department_head' && department) {
      const dept = data.departments.find(d => d.name.toLowerCase() === department.toLowerCase());
      if (!dept) {
        return res.json({ valid: false, conflict: false, message: 'Department not found' });
      }
      if (dept.head_id && dept.head_id !== excludeId) {
        const existing = data.employees.find(e => e.id === dept.head_id);
        if (existing) {
          return res.json({
            valid: false,
            conflict: true,
            message: `${existing.first_name} ${existing.last_name} is already the head of ${dept.name}. Change their hierarchy role first before assigning a new head.`
          });
        }
      }
      return res.json({ valid: true, conflict: false });
    }
    
    res.json({ valid: true, conflict: false });
  } catch (error) {
    console.error('Error validating hierarchy:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get potential managers (only department heads and top-level executives)
app.get('/api/managers', (req, res) => {
  try {
    const { exclude_id } = req.query;
    const excludeId = exclude_id ? parseInt(exclude_id) : null;
    
    // Get all department head IDs
    const departmentHeadIds = new Set(
      store.data.departments
        .filter(d => d.head_id)
        .map(d => d.head_id)
    );
    
    // Get top-level executive IDs (those with no reports_to) - include both active and onleave
    const topLevelIds = new Set(
      store.data.employees
        .filter(e => !e.reports_to && e.status !== 'inactive')
        .map(e => e.id)
    );
    
    // Get ALL department heads and top-level executives as potential managers
    // Don't exclude subordinates - allow hierarchy restructuring
    const managers = store.data.employees
      .filter(emp => {
        // Exclude the current employee (can't report to self)
        if (excludeId && emp.id === excludeId) return false;
        // Must be active or on leave (not inactive)
        if (emp.status === 'inactive') return false;
        // Must be either a department head OR a top-level executive
        return departmentHeadIds.has(emp.id) || topLevelIds.has(emp.id);
      })
      .map(emp => {
        const dept = store.data.departments.find(d => d.id === emp.department_id);
        const position = store.data.positions?.find(p => p.id === emp.position_id);
        const isHead = departmentHeadIds.has(emp.id);
        const headOfDept = isHead ? store.data.departments.find(d => d.head_id === emp.id) : null;
        return {
          id: emp.id,
          name: `${emp.first_name} ${emp.last_name}`,
          role: emp.role,
          department_name: headOfDept ? headOfDept.name : (dept ? dept.name : null),
          position_level: position ? position.level : 99,
          avatar_color: emp.avatar_color,
          is_department_head: isHead,
          is_top_level: topLevelIds.has(emp.id)
        };
      })
      .sort((a, b) => a.position_level - b.position_level); // Sort by hierarchy level
    
    res.json(managers);
  } catch (error) {
    console.error('Error fetching managers:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get direct reports for a manager
app.get('/api/employees/:id/direct-reports', (req, res) => {
  try {
    const managerId = parseInt(req.params.id);
    
    const directReports = store.data.employees
      .filter(emp => emp.reports_to === managerId)
      .map(emp => {
        const dept = store.data.departments.find(d => d.id === emp.department_id);
        return {
          ...emp,
          department_name: dept ? dept.name : null
        };
      });
    
    res.json(directReports);
  } catch (error) {
    console.error('Error fetching direct reports:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get reporting hierarchy for an employee
app.get('/api/employees/:id/hierarchy', (req, res) => {
  try {
    const employeeId = parseInt(req.params.id);
    const employee = store.data.employees.find(e => e.id === employeeId);
    
    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    
    // Get reporting chain (upward)
    const reportingChain = [];
    let currentId = employee.reports_to;
    
    while (currentId) {
      const manager = store.data.employees.find(e => e.id === currentId);
      if (manager) {
        reportingChain.push({
          id: manager.id,
          name: `${manager.first_name} ${manager.last_name}`,
          role: manager.role,
          avatar_color: manager.avatar_color
        });
        currentId = manager.reports_to;
      } else {
        break;
      }
    }
    
    // Get direct reports (downward)
    const directReports = store.data.employees
      .filter(e => e.reports_to === employeeId)
      .map(e => ({
        id: e.id,
        name: `${e.first_name} ${e.last_name}`,
        role: e.role,
        avatar_color: e.avatar_color
      }));
    
    res.json({
      employee: {
        id: employee.id,
        name: `${employee.first_name} ${employee.last_name}`,
        role: employee.role,
        avatar_color: employee.avatar_color
      },
      reportingChain,
      directReports
    });
  } catch (error) {
    console.error('Error fetching hierarchy:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==================== GENERAL ====================

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ==================== NOTIFICATIONS ENDPOINTS ====================

// Get notifications for user
app.get('/api/notifications', (req, res) => {
  try {
    const { user_id } = req.query;
    let notifications = store.data.notifications;
    
    // Filter by user_id if provided, or get global notifications (user_id = null)
    if (user_id) {
      notifications = notifications.filter(n => n.user_id === null || n.user_id === parseInt(user_id));
    }
    
    // Sort by date descending
    notifications = notifications.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    
    res.json({
      notifications,
      unread_count: notifications.filter(n => !n.is_read).length
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mark notification as read
app.patch('/api/notifications/:id/read', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const index = store.data.notifications.findIndex(n => n.id === id);
    
    if (index === -1) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    
    store.data.notifications[index].is_read = true;
    store.save();
    
    res.json({ message: 'Notification marked as read' });
  } catch (error) {
    console.error('Error updating notification:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mark all notifications as read
app.patch('/api/notifications/mark-all-read', (req, res) => {
  try {
    const { user_id } = req.body;
    
    store.data.notifications.forEach((n, index) => {
      if (n.user_id === null || n.user_id === user_id) {
        store.data.notifications[index].is_read = true;
      }
    });
    
    store.save();
    res.json({ message: 'All notifications marked as read' });
  } catch (error) {
    console.error('Error updating notifications:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create notification (for system events)
app.post('/api/notifications', (req, res) => {
  try {
    const { user_id, type, title, message } = req.body;
    
    const newNotification = {
      id: Math.max(...store.data.notifications.map(n => n.id), 0) + 1,
      user_id: user_id || null,
      type: type || 'system',
      title,
      message,
      is_read: false,
      created_at: new Date().toISOString()
    };
    
    store.data.notifications.push(newNotification);
    store.save();
    
    res.status(201).json({ message: 'Notification created', notification: newNotification });
  } catch (error) {
    console.error('Error creating notification:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==================== FAQ ENDPOINTS ====================

// Get all FAQs
app.get('/api/faqs', (req, res) => {
  try {
    const { category } = req.query;
    let faqs = store.data.faqs;
    
    if (category) {
      faqs = faqs.filter(f => f.category.toLowerCase() === category.toLowerCase());
    }
    
    // Group by category
    const categories = [...new Set(faqs.map(f => f.category))];
    
    res.json({
      faqs,
      categories
    });
  } catch (error) {
    console.error('Error fetching FAQs:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==================== PROFILE ENDPOINTS ====================

// Get logged-in user profile
app.get('/api/profile/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const data = store.data;
    const employee = data.employees.find(e => e.id === id);
    
    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    
    const department = data.departments.find(d => d.id === employee.department_id);
    const manager = employee.reports_to ? data.employees.find(e => e.id === employee.reports_to) : null;
    const user = data.users.find(u => u.employee_id === id);
    
    // Calculate dynamic status based on approved leaves
    const dynamicStatus = getDynamicStatus(employee.id, employee.status, data.leave_requests);
    const leaveInfo = dynamicStatus === 'onleave' 
      ? getLeaveInfo(employee.id, data.leave_requests, data.leave_types) 
      : null;
    
    // Get leave balances
    const currentYear = new Date().getFullYear();
    const leaveBalances = data.leave_balances
      .filter(lb => lb.employee_id === id && lb.year === currentYear)
      .map(lb => {
        const leaveType = data.leave_types.find(lt => lt.id === lb.leave_type_id);
        return {
          ...lb,
          leave_type_name: leaveType?.name,
          color: leaveType?.color
        };
      });
    
    res.json({
      ...employee,
      status: dynamicStatus,
      leave_info: leaveInfo,
      department_name: department?.name || null,
      manager_name: manager ? `${manager.first_name} ${manager.last_name}` : null,
      manager_role: manager?.role || null,
      username: user?.username || null,
      email: user?.email || employee.email,
      last_login: user?.last_login || null,
      leave_balances: leaveBalances
    });
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update profile
app.put('/api/profile/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const index = store.data.employees.findIndex(e => e.id === id);
    
    if (index === -1) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    
    // Fields that can be updated by the user themselves
    const allowedFields = [
      'phone', 'personal_email', 'address', 'city', 'state', 'zip_code', 'country',
      'emergency_contact_name', 'emergency_contact_phone', 'emergency_contact_relationship',
      'blood_group', 'marital_status', 'avatar_color', 'date_of_birth', 'gender'
    ];
    
    const updates = {};
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });
    
    store.data.employees[index] = { ...store.data.employees[index], ...updates };
    store.save();
    
    // Add activity
    const employee = store.data.employees[index];
    const activity = {
      id: Math.max(...store.data.activities.map(a => a.id), 0) + 1,
      employee_id: id,
      activity_type: 'profile_update',
      description: `${employee.first_name} ${employee.last_name} updated their profile`,
      status: 'success',
      created_at: new Date().toISOString()
    };
    store.data.activities.push(activity);
    store.save();
    
    res.json({ message: 'Profile updated successfully', employee: store.data.employees[index] });
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/reset', async (req, res) => {
  try {
    await store.reset();
    res.json({ message: 'Data reset successfully' });
  } catch (error) {
    console.error('Error resetting data:', error);
    res.status(500).json({ error: 'Failed to reset data' });
  }
});

// Fix employees with missing department_id on startup
const fixMissingDepartmentIds = () => {
  let fixed = 0;
  store.data.employees.forEach(emp => {
    // If has department_name but no department_id, resolve it
    if (emp.department_name && !emp.department_id) {
      const dept = store.data.departments.find(d => d.name === emp.department_name);
      if (dept) {
        emp.department_id = dept.id;
        fixed++;
      }
    }
    // If has reports_to but no department_id, inherit from manager
    if (emp.reports_to && !emp.department_id) {
      const manager = store.data.employees.find(e => e.id === emp.reports_to);
      if (manager && manager.department_id) {
        emp.department_id = manager.department_id;
        const dept = store.data.departments.find(d => d.id === manager.department_id);
        if (dept) {
          emp.department_name = dept.name;
        }
        fixed++;
      }
    }
  });
  if (fixed > 0) {
    store.save();
    console.log(`Fixed department_id for ${fixed} employee(s)`);
  }
};

// Sync reports_to and reporting_manager_id fields (they must be the same)
const syncReportingFields = () => {
  const data = store.data;
  let synced = 0;
  
  data.employees.forEach((emp, index) => {
    // If reports_to exists but reporting_manager_id doesn't match
    if (emp.reports_to !== emp.reporting_manager_id) {
      if (emp.reports_to !== undefined && emp.reports_to !== null) {
        // Use reports_to as source of truth
        data.employees[index].reporting_manager_id = emp.reports_to;
        synced++;
        console.log(`[Field Sync] ${emp.first_name} ${emp.last_name}: reporting_manager_id -> ${emp.reports_to}`);
      } else if (emp.reporting_manager_id !== undefined && emp.reporting_manager_id !== null) {
        // Use reporting_manager_id as source of truth
        data.employees[index].reports_to = emp.reporting_manager_id;
        synced++;
        console.log(`[Field Sync] ${emp.first_name} ${emp.last_name}: reports_to -> ${emp.reporting_manager_id}`);
      }
    }
  });
  
  if (synced > 0) {
    store.save();
    console.log(`[Field Sync] Synced ${synced} employee reporting field(s)`);
  } else {
    console.log('[Field Sync] All reporting fields are in sync');
  }
};

// Sync user roles based on department head status
// Rule: Department Head = Manager (role_id: 2), unless already Admin (role_id: 1)
// Rule: Non-department head = Employee (role_id: 3), unless Admin
const syncRolesWithDepartmentHeads = () => {
  const data = store.data;
  let updated = 0;
  
  // Get all department head IDs
  const departmentHeadIds = new Set(
    data.departments
      .filter(d => d.head_id)
      .map(d => d.head_id)
  );
  
  // Get top-level executive IDs (they should remain as they are - Admin or Manager based on manual assignment)
  const topLevelIds = new Set(
    data.employees
      .filter(e => !e.reports_to && e.status !== 'inactive')
      .map(e => e.id)
  );
  
  data.users.forEach((user, index) => {
    // Skip top-level executives - their roles are managed manually
    if (topLevelIds.has(user.employee_id)) {
      return;
    }
    
    // Skip admins - they can stay admin regardless
    if (user.role_id === 1) {
      return;
    }
    
    const isDepartmentHead = departmentHeadIds.has(user.employee_id);
    
    if (isDepartmentHead && user.role_id !== 2) {
      // Should be Manager
      data.users[index].role_id = 2;
      const emp = data.employees.find(e => e.id === user.employee_id);
      console.log(`[Role Sync] Promoted ${emp?.first_name || 'Unknown'} ${emp?.last_name || ''} to Manager (is department head)`);
      updated++;
    } else if (!isDepartmentHead && user.role_id === 2) {
      // Should be Employee (was Manager but no longer a head)
      data.users[index].role_id = 3;
      const emp = data.employees.find(e => e.id === user.employee_id);
      console.log(`[Role Sync] Changed ${emp?.first_name || 'Unknown'} ${emp?.last_name || ''} to Employee (not a department head)`);
      updated++;
    }
  });
  
  if (updated > 0) {
    store.save();
    console.log(`[Role Sync] Updated ${updated} user role(s) based on department head status`);
  } else {
    console.log('[Role Sync] All user roles are correctly synced with department head status');
  }
};

// Start server (wait for MongoDB connection first)
store.init().then(() => {
  app.listen(PORT, () => {
    console.log(`HRMS Backend running on http://localhost:${PORT}`);
    fixMissingDepartmentIds();
    syncReportingFields();
    syncRolesWithDepartmentHeads();
  });
}).catch(err => {
  console.error('Failed to connect to MongoDB:', err.message);
  process.exit(1);
});
