const API_BASE_URL = `${process.env.REACT_APP_API_URL || 'http://localhost:5000'}/api`;

export const api = {
  // Dashboard
  getDashboardStats: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetch(`${API_BASE_URL}/dashboard/stats${query ? '?' + query : ''}`).then(res => res.json());
  },
  getDashboardActivities: (limit = 4) => fetch(`${API_BASE_URL}/dashboard/activities?limit=${limit}`).then(res => res.json()),
  getDashboardEvents: (limit = 5) => fetch(`${API_BASE_URL}/dashboard/events?limit=${limit}`).then(res => res.json()),
  
  // Activities
  getAllActivities: () => fetch(`${API_BASE_URL}/activities`).then(res => res.json()),
  
  // Events
  getAllEvents: (month, year) => {
    let url = `${API_BASE_URL}/events`;
    if (month && year) url += `?month=${month}&year=${year}`;
    return fetch(url).then(res => res.json());
  },
  createEvent: (data) => fetch(`${API_BASE_URL}/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(res => res.json()),
  deleteEvent: (id) => fetch(`${API_BASE_URL}/events/${id}`, { method: 'DELETE' }).then(res => res.json()),
  
  // Employees
  getEmployees: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetch(`${API_BASE_URL}/employees${query ? '?' + query : ''}`).then(res => res.json());
  },
  getEmployee: (id) => fetch(`${API_BASE_URL}/employees/${id}`).then(res => res.json()),
  getEmployeeStats: () => fetch(`${API_BASE_URL}/employees/stats/overview`).then(res => res.json()),
  createEmployee: (data) => fetch(`${API_BASE_URL}/employees`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(res => res.json()),
  updateEmployee: (id, data) => fetch(`${API_BASE_URL}/employees/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(res => res.json()),
  deleteEmployee: (id) => fetch(`${API_BASE_URL}/employees/${id}`, { method: 'DELETE' }).then(res => res.json()),
  
  // Departments
  getDepartments: () => fetch(`${API_BASE_URL}/departments`).then(res => res.json()),
  getDepartmentStats: () => fetch(`${API_BASE_URL}/departments/stats`).then(res => res.json()),
  
  // Leave
  getLeaveRequests: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetch(`${API_BASE_URL}/leave-requests${query ? '?' + query : ''}`).then(res => res.json());
  },
  createLeaveRequest: (data) => fetch(`${API_BASE_URL}/leave-requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(res => res.json()),
  updateLeaveRequest: (id, status) => fetch(`${API_BASE_URL}/leave-requests/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status })
  }).then(res => res.json()),
  getLeaveBalances: (employeeId, year) => 
    fetch(`${API_BASE_URL}/leave-balances/${employeeId}?year=${year || new Date().getFullYear()}`).then(res => res.json()),
  getLeaveTypes: () => fetch(`${API_BASE_URL}/leave-types`).then(res => res.json()),
  getPendingApprovals: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetch(`${API_BASE_URL}/pending-approvals${query ? '?' + query : ''}`).then(res => res.json());
  },
  
  // Attendance
  getAttendanceSummary: () => fetch(`${API_BASE_URL}/attendance/summary`).then(res => res.json()),
  checkIn: (employee_id, location) => fetch(`${API_BASE_URL}/attendance/check-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ employee_id, location })
  }).then(res => res.json()),
  checkOut: (employee_id) => fetch(`${API_BASE_URL}/attendance/check-out`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ employee_id })
  }).then(res => res.json()),
  
  // Users
  getUsers: () => fetch(`${API_BASE_URL}/users`).then(res => res.json()),
  getUserStats: () => fetch(`${API_BASE_URL}/users/stats`).then(res => res.json()),
  createUser: (data) => fetch(`${API_BASE_URL}/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(res => res.json()),
  updateUser: (id, data) => fetch(`${API_BASE_URL}/users/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(res => res.json()),
  deleteUser: (id) => fetch(`${API_BASE_URL}/users/${id}`, { method: 'DELETE' }).then(res => res.json()),
  
  // Roles
  getRoles: () => fetch(`${API_BASE_URL}/roles`).then(res => res.json()),
  createRole: (data) => fetch(`${API_BASE_URL}/roles`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(res => res.json()),
  updateRole: (id, data) => fetch(`${API_BASE_URL}/roles/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(res => res.json()),
  deleteRole: (id) => fetch(`${API_BASE_URL}/roles/${id}`, { method: 'DELETE' }).then(res => res.json()),
  
  // Settings
  getSettings: () => fetch(`${API_BASE_URL}/settings`).then(res => res.json()),
  updateSettings: (data) => fetch(`${API_BASE_URL}/settings`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(res => res.json()),
  getWorkingHours: () => fetch(`${API_BASE_URL}/settings/working-hours`).then(res => res.json()),
  updateWorkingHours: (data) => fetch(`${API_BASE_URL}/settings/working-hours`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(res => res.json()),
  
  // Leave Types/Policies
  getLeaveTypesSettings: () => fetch(`${API_BASE_URL}/settings/leave-types`).then(res => res.json()),
  createLeaveType: (data) => fetch(`${API_BASE_URL}/settings/leave-types`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(res => res.json()),
  updateLeaveType: (id, data) => fetch(`${API_BASE_URL}/settings/leave-types/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(res => res.json()),
  deleteLeaveType: (id) => fetch(`${API_BASE_URL}/settings/leave-types/${id}`, { method: 'DELETE' }).then(res => res.json()),
  
  // Payroll Settings
  getPayrollSettings: () => fetch(`${API_BASE_URL}/settings/payroll`).then(res => res.json()),
  updatePayrollSettings: (data) => fetch(`${API_BASE_URL}/settings/payroll`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(res => res.json()),
  
  // Notification Settings
  getNotificationSettings: () => fetch(`${API_BASE_URL}/settings/notifications`).then(res => res.json()),
  updateNotificationSettings: (data) => fetch(`${API_BASE_URL}/settings/notifications`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(res => res.json()),
  
  // Security Settings
  getSecuritySettings: () => fetch(`${API_BASE_URL}/settings/security`).then(res => res.json()),
  updateSecuritySettings: (data) => fetch(`${API_BASE_URL}/settings/security`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(res => res.json()),
  
  // Utility
  healthCheck: () => fetch(`${API_BASE_URL}/health`).then(res => res.json()),
  resetData: () => fetch(`${API_BASE_URL}/reset`, { method: 'POST' }).then(res => res.json())
};

export default api;
