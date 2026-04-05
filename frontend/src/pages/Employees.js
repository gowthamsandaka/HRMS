import React, { useState, useEffect } from 'react';
import { 
  Users, 
  UserCheck, 
  UserX, 
  Building2,
  Search,
  Filter,
  Download,
  Plus,
  Eye,
  Edit,
  Trash2,
  Mail,
  Phone,
  X,
  Calendar,
  Briefcase,
  IndianRupee,
  MapPin,
  User,
  ChevronRight,
  Shield,
  Info
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import './Employees.css';

const Employees = () => {
  const { user, isAdmin, isManager } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [subordinateIds, setSubordinateIds] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [positions, setPositions] = useState([]);
  const [managers, setManagers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('All Departments');
  const [statusFilter, setStatusFilter] = useState('All Status');
  const [showModal, setShowModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [viewingEmployee, setViewingEmployee] = useState(null);
  const [formError, setFormError] = useState('');
  const [hierarchyWarning, setHierarchyWarning] = useState('');

  const [employeeForm, setEmployeeForm] = useState({
    name: '',
    email: '',
    phone: '',
    personalEmail: '',
    dateOfBirth: '',
    gender: '',
    bloodGroup: '',
    maritalStatus: '',
    department: '',
    position: '',
    reports_to: '',
    hierarchyRole: 'employee',
    salary: '',
    joiningDate: '',
    status: 'active',
    address: '',
    city: '',
    state: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    emergencyContactRelationship: ''
  });

  const avatarColors = ['blue', 'purple', 'green', 'orange', 'pink', 'teal', 'red', 'indigo'];

  useEffect(() => {
    fetchEmployees();
    fetchDepartments();
    fetchPositions();
  }, []);

  const fetchDepartments = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/departments');
      const data = await response.json();
      setDepartments(data.map(d => d.name));
    } catch (error) {
      console.error('Error fetching departments:', error);
    }
  };

  const fetchEmployees = async () => {
    try {
      setLoading(true);
      
      let data;
      // If admin, fetch all employees; if manager, fetch only their team
      if (isAdmin()) {
        data = await api.getEmployees();
      } else if (user?.employee_id) {
        // Fetch manager's team
        const response = await fetch(`http://localhost:5000/api/employees/my-team/${user.employee_id}`);
        const teamData = await response.json();
        data = teamData.team || [];
        setSubordinateIds(teamData.subordinateIds || []);
      } else {
        data = [];
      }
      
      // Transform the API response to match expected format
      const transformed = data.map(emp => ({
        id: emp.id,
        employeeId: emp.employee_id,
        name: emp.name || `${emp.first_name} ${emp.last_name}`,
        email: emp.email,
        phone: emp.phone,
        department: emp.department_name || emp.department,
        position: emp.role,
        position_id: emp.position_id,
        reports_to: emp.reports_to,
        reporting_manager_id: emp.reporting_manager_id,
        status: emp.status,
        joiningDate: emp.joining_date,
        salary: emp.salary,
        address: emp.address || '',
        emergencyContactName: emp.emergency_contact_name || '',
        emergencyContactPhone: emp.emergency_contact_phone || '',
        emergencyContactRelationship: emp.emergency_contact_relationship || '',
        personalEmail: emp.personal_email || '',
        dateOfBirth: emp.date_of_birth || '',
        gender: emp.gender || '',
        bloodGroup: emp.blood_group || '',
        maritalStatus: emp.marital_status || '',
        city: emp.city || '',
        state: emp.state || '',
        is_department_head: emp.is_department_head || false,
        head_of_department: emp.head_of_department || null,
        avatar_color: emp.avatar_color || 'blue'
      }));
      setEmployees(transformed);
      
      // Also fetch managers
      fetchManagers();
    } catch (error) {
      console.error('Error fetching employees:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchPositions = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/positions');
      const data = await response.json();
      setPositions(data);
    } catch (error) {
      console.error('Error fetching positions:', error);
    }
  };

  const fetchManagers = async (excludeId = null) => {
    try {
      const url = excludeId 
        ? `http://localhost:5000/api/managers?exclude_id=${excludeId}`
        : 'http://localhost:5000/api/managers';
      const response = await fetch(url);
      const data = await response.json();
      setManagers(data);
    } catch (error) {
      console.error('Error fetching managers:', error);
    }
  };

  const getManagerName = (managerId) => {
    if (!managerId) return 'None (Top Level)';
    const manager = managers.find(m => m.id === managerId);
    return manager ? manager.name : 'Unknown';
  };

  const getAvatarColor = (name) => {
    const index = name.charCodeAt(0) % avatarColors.length;
    return avatarColors[index];
  };

  const getInitials = (name) => {
    if (!name) return '??';
    const names = name.split(' ');
    return names.length >= 2 
      ? (names[0][0] || '') + (names[1][0] || '') 
      : names[0].substring(0, 2);
  };

  const getDepartmentColor = (dept) => {
    const colors = {
      'Engineering': 'blue',
      'Product': 'purple',
      'Design': 'pink',
      'HR': 'green',
      'Finance': 'orange',
      'Marketing': 'teal',
      'Operations': 'yellow'
    };
    return colors[dept] || 'gray';
  };

  const filteredEmployees = employees.filter(emp => {
    const matchesSearch = emp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         emp.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         emp.id.toString().toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDept = departmentFilter === 'All Departments' || emp.department === departmentFilter;
    const matchesStatus = statusFilter === 'All Status' || emp.status === statusFilter.toLowerCase();
    return matchesSearch && matchesDept && matchesStatus;
  });

  const stats = [
    { title: 'Total Employees', value: employees.length.toString(), icon: Users, iconColor: 'blue' },
    { title: 'Active', value: employees.filter(e => e.status === 'active').length.toString(), icon: UserCheck, iconColor: 'green' },
    { title: 'On Leave', value: employees.filter(e => e.status === 'onleave').length.toString(), icon: UserX, iconColor: 'orange' },
    { title: 'Departments', value: [...new Set(employees.map(e => e.department))].length.toString(), icon: Building2, iconColor: 'purple' }
  ];

  const handleAddEmployee = () => {
    setEditingEmployee(null);
    setFormError('');
    setEmployeeForm({
      name: '',
      email: '',
      phone: '',
      personalEmail: '',
      dateOfBirth: '',
      gender: '',
      bloodGroup: '',
      maritalStatus: '',
      department: '',
      position: '',
      reports_to: '',
      hierarchyRole: 'employee',
      salary: '',
      joiningDate: new Date().toISOString().split('T')[0],
      status: 'active',
      address: '',
      city: '',
      state: '',
      emergencyContactName: '',
      emergencyContactPhone: '',
      emergencyContactRelationship: ''
    });
    setHierarchyWarning('');
    fetchManagers(); // Refresh managers list
    setShowModal(true);
  };

  const handleEditEmployee = (employee) => {
    setEditingEmployee(employee);
    setFormError('');
    // Determine hierarchy role from employee data
    let hierarchyRole = 'employee';
    if (!employee.reports_to && !employee.reporting_manager_id) {
      hierarchyRole = 'top_hierarchy';
    } else if (employee.is_department_head) {
      hierarchyRole = 'department_head';
    }
    setEmployeeForm({
      name: employee.name,
      email: employee.email,
      phone: employee.phone,
      personalEmail: employee.personalEmail || '',
      dateOfBirth: employee.dateOfBirth || '',
      gender: employee.gender || '',
      bloodGroup: employee.bloodGroup || '',
      maritalStatus: employee.maritalStatus || '',
      department: employee.department || '',
      position: employee.position,
      reports_to: employee.reports_to || '',
      hierarchyRole: hierarchyRole,
      salary: employee.salary.toString(),
      joiningDate: employee.joiningDate,
      status: employee.status,
      address: employee.address || '',
      city: employee.city || '',
      state: employee.state || '',
      emergencyContactName: employee.emergencyContactName || '',
      emergencyContactPhone: employee.emergencyContactPhone || '',
      emergencyContactRelationship: employee.emergencyContactRelationship || ''
    });
    setHierarchyWarning('');
    fetchManagers(employee.id); // Refresh managers excluding current employee
    setShowModal(true);
  };

  const handleViewEmployee = (employee) => {
    setViewingEmployee(employee);
    setShowViewModal(true);
  };

  // Shared: validate hierarchy combination (department + role)
  const validateHierarchyCombination = async (dept, role) => {
    setHierarchyWarning('');
    if (role === 'employee' || !role) return;
    // For department_head, only validate if department is set
    if (role === 'department_head' && !dept) return;
    try {
      const excludeId = editingEmployee ? editingEmployee.id : '';
      let url = `http://localhost:5000/api/hierarchy/validate?role=${role}`;
      if (dept) url += `&department=${encodeURIComponent(dept)}`;
      if (excludeId) url += `&exclude_id=${excludeId}`;
      const response = await fetch(url);
      const data = await response.json();
      if (!data.valid && data.conflict) {
        setHierarchyWarning(data.message);
      }
    } catch (error) {
      console.error('Error validating hierarchy:', error);
    }
  };

  // Shared: auto-assign reports_to based on department + role
  const autoAssignReportsTo = async (deptName, role) => {
    if (role === 'top_hierarchy' || !deptName) return;
    try {
      if (role === 'department_head') {
        // Department head reports to CEO
        const topEmps = managers.find(m => m.is_top_level);
        setEmployeeForm(prev => ({
          ...prev,
          reports_to: topEmps ? topEmps.id.toString() : ''
        }));
        return;
      }
      // Regular employee - reports to dept head or CEO fallback
      const excludeId = editingEmployee ? editingEmployee.id : '';
      const response = await fetch(
        `http://localhost:5000/api/departments/reporting-info/${encodeURIComponent(deptName)}${excludeId ? `?exclude_id=${excludeId}` : ''}`
      );
      const data = await response.json();
      if (data.reporting_manager_id) {
        setEmployeeForm(prev => ({
          ...prev,
          reports_to: data.reporting_manager_id.toString()
        }));
      }
    } catch (error) {
      console.error('Error auto-assigning reports to:', error);
    }
  };

  // Handle department change - works regardless of whether role was chosen first
  const handleDepartmentChange = async (deptName) => {
    setHierarchyWarning('');
    const currentRole = employeeForm.hierarchyRole;
    if (!deptName) {
      setEmployeeForm(prev => ({...prev, department: '', reports_to: ''}));
      return;
    }
    setEmployeeForm(prev => ({...prev, department: deptName}));
    if (currentRole === 'top_hierarchy') return;
    await autoAssignReportsTo(deptName, currentRole);
    await validateHierarchyCombination(deptName, currentRole);
  };

  // Handle hierarchy role change - works regardless of whether dept was chosen first
  const handleHierarchyRoleChange = async (role) => {
    setHierarchyWarning('');
    const currentDept = employeeForm.department;
    if (role === 'top_hierarchy') {
      setEmployeeForm(prev => ({
        ...prev,
        hierarchyRole: role,
        department: '',
        reports_to: ''
      }));
      await validateHierarchyCombination('', role);
      return;
    }
    setEmployeeForm(prev => ({...prev, hierarchyRole: role}));
    if (currentDept) {
      await autoAssignReportsTo(currentDept, role);
      await validateHierarchyCombination(currentDept, role);
    }
  };

  // Handle reporting manager change - auto-populate department
  const handleReportsToChange = (managerId) => {
    if (managerId) {
      const manager = managers.find(m => m.id === parseInt(managerId));
      // Only auto-populate department if manager has a department
      if (manager && manager.department_name) {
        setEmployeeForm(prev => ({
          ...prev,
          reports_to: managerId,
          department: manager.department_name
        }));
      } else {
        // Manager is top-level (no department), keep current department selection
        setEmployeeForm(prev => ({...prev, reports_to: managerId}));
      }
    } else {
      // No manager selected - keep department as is (don't clear it)
      setEmployeeForm(prev => ({...prev, reports_to: ''}));
    }
  };

  const handleDeleteEmployee = async (employeeId) => {
    if (window.confirm('Are you sure you want to delete this employee?')) {
      try {
        await api.deleteEmployee(employeeId);
        fetchEmployees();
      } catch (error) {
        console.error('Error deleting employee:', error);
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      // Parse name into first_name and last_name
      const nameParts = employeeForm.name.trim().split(' ');
      const firstName = nameParts[0];
      const lastName = nameParts.slice(1).join(' ') || nameParts[0];
      
      // Find the position ID from the selected position name
      const selectedPosition = positions.find(p => p.name === employeeForm.position);
      
      const employeeData = {
        first_name: firstName,
        last_name: lastName,
        email: employeeForm.email,
        phone: employeeForm.phone,
        personal_email: employeeForm.personalEmail,
        date_of_birth: employeeForm.dateOfBirth,
        gender: employeeForm.gender,
        blood_group: employeeForm.bloodGroup,
        marital_status: employeeForm.maritalStatus,
        department_name: employeeForm.department,
        role: employeeForm.position,
        position_id: selectedPosition ? selectedPosition.id : null,
        reports_to: employeeForm.reports_to ? parseInt(employeeForm.reports_to) : null,
        hierarchy_role: employeeForm.hierarchyRole,
        salary: parseInt(employeeForm.salary),
        joining_date: employeeForm.joiningDate,
        status: employeeForm.status,
        address: employeeForm.address,
        city: employeeForm.city,
        state: employeeForm.state,
        emergency_contact_name: employeeForm.emergencyContactName,
        emergency_contact_phone: employeeForm.emergencyContactPhone,
        emergency_contact_relationship: employeeForm.emergencyContactRelationship
      };

      if (editingEmployee) {
        const response = await fetch(`http://localhost:5000/api/employees/${editingEmployee.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(employeeData)
        });
        
        if (!response.ok) {
          const errorData = await response.json();
          setFormError(errorData.error || 'Failed to update employee');
          return;
        }
      } else {
        const response = await fetch(`http://localhost:5000/api/employees`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(employeeData)
        });
        
        if (!response.ok) {
          const errorData = await response.json();
          setFormError(errorData.error || 'Failed to create employee');
          return;
        }
      }
      setFormError('');
      setHierarchyWarning('');
      setShowModal(false);
      fetchEmployees();
    } catch (error) {
      console.error('Error saving employee:', error);
      setFormError('An error occurred while saving. Please try again.');
    }
  };

  const formatSalary = (salary) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(salary);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  // Check if manager can edit this employee (only their subordinates)
  const canEditEmployee = (employeeId) => {
    if (isAdmin()) return true;
    return subordinateIds.includes(employeeId);
  };

  return (
    <div className="employees-page">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1>{isAdmin() ? 'Employee Management' : 'My Team'}</h1>
          <p>{isAdmin() ? 'Manage and view employee information' : `Managing ${employees.length} team member${employees.length !== 1 ? 's' : ''}`}</p>
        </div>
        <div className="header-actions">
          {isAdmin() && (
            <>
              <button className="btn btn-secondary">
                <Download size={18} />
                Export
              </button>
              <button className="btn btn-primary" onClick={handleAddEmployee}>
                <Plus size={18} />
                Add Employee
              </button>
            </>
          )}
        </div>
      </div>

      {/* Manager Info Banner */}
      {!isAdmin() && user && (
        <div className="manager-info-banner">
          <div className="info-icon">
            <Info size={24} />
          </div>
          <div className="info-content">
            <h4>Team Overview</h4>
            <p>You can view and manage employees who report to you. For other actions, contact your admin.</p>
          </div>
        </div>
      )}

      {/* Stats Cards */}
      <div className="stats-grid">
        {stats.map((stat, index) => (
          <div className="stat-card" key={index}>
            <div className="stat-info">
              <h3>{stat.title}</h3>
              <div className="stat-value">{stat.value}</div>
            </div>
            <div className={`stat-icon ${stat.iconColor}`}>
              <stat.icon size={22} />
            </div>
          </div>
        ))}
      </div>

      {/* Employee Directory */}
      <div className="card employee-directory">
        <div className="directory-header">
          <div>
            <h2>Employee Directory</h2>
            <p>Search and filter employees</p>
          </div>
        </div>

        {/* Filters */}
        <div className="filters-row">
          <div className="search-input-wrapper">
            <Search size={18} className="search-icon" />
            <input
              type="text"
              placeholder="Search by name, email, or employee ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <select 
            value={departmentFilter} 
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="filter-select"
          >
            <option>All Departments</option>
            {departments.map(dept => (
              <option key={dept}>{dept}</option>
            ))}
          </select>
          <select 
            value={statusFilter} 
            onChange={(e) => setStatusFilter(e.target.value)}
            className="filter-select"
          >
            <option>All Status</option>
            <option>Active</option>
            <option>On Leave</option>
            <option>Inactive</option>
          </select>
          <button className="btn btn-filter">
            <Filter size={18} />
            More Filters
          </button>
        </div>

        {/* Employee Table */}
        <div className="table-container">
          {loading ? (
            <div className="loading-state">Loading employees...</div>
          ) : filteredEmployees.length === 0 ? (
            <div className="empty-state">
              <Users size={48} />
              <h3>No employees found</h3>
              <p>Try adjusting your search or filter criteria</p>
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th>Joining Date</th>
                  <th>Salary</th>
                  <th>Contact</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmployees.map((employee) => (
                  <tr key={employee.id}>
                    <td>
                      <div className="employee-info">
                        <div className={`avatar ${getAvatarColor(employee.name)}`}>
                          {getInitials(employee.name)}
                        </div>
                        <div className="employee-details">
                          <span className="employee-name">{employee.name}</span>
                          <span className="employee-role">
                            {employee.position}
                            {employee.is_department_head && (
                              <span className="head-indicator">HEAD</span>
                            )}
                          </span>
                          <span className="employee-id">{employee.employeeId}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      {employee.department ? (
                        <span className={`department-badge ${getDepartmentColor(employee.department)}`}>
                          {employee.department}
                        </span>
                      ) : (
                        <span className="department-badge top-level">
                          Top Level
                        </span>
                      )}
                    </td>
                    <td>
                      <span className={`status-badge ${employee.status}`}>
                        {employee.status === 'active' ? 'Active' : 
                         employee.status === 'onleave' ? 'On Leave' : 'Inactive'}
                      </span>
                    </td>
                    <td>{formatDate(employee.joiningDate)}</td>
                    <td className="salary-cell">{formatSalary(employee.salary)}</td>
                    <td>
                      <div className="contact-info">
                        <div className="contact-item">
                          <Mail size={14} />
                          <span>{employee.email}</span>
                        </div>
                        <div className="contact-item">
                          <Phone size={14} />
                          <span>{employee.phone}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="actions">
                        <button 
                          className="action-btn view" 
                          title="View"
                          onClick={() => handleViewEmployee(employee)}
                        >
                          <Eye size={16} />
                        </button>
                        {canEditEmployee(employee.id) && (
                          <>
                            <button 
                              className="action-btn edit" 
                              title="Edit"
                              onClick={() => handleEditEmployee(employee)}
                            >
                              <Edit size={16} />
                            </button>
                            {isAdmin() && (
                              <button 
                                className="action-btn delete" 
                                title="Delete"
                                onClick={() => handleDeleteEmployee(employee.id)}
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Add/Edit Employee Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content large" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editingEmployee ? 'Edit Employee' : 'Add New Employee'}</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              {formError && (
                <div className="form-error-message">
                  <span>⚠️ {formError}</span>
                </div>
              )}
              <div className="form-section">
                <h3><User size={16} /> Personal Information</h3>
                <div className="form-row">
                  <div className="form-group">
                    <label>Full Name *</label>
                    <input 
                      type="text" 
                      value={employeeForm.name}
                      onChange={(e) => setEmployeeForm(prev => ({...prev, name: e.target.value}))}
                      placeholder="Enter full name"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Email *</label>
                    <input 
                      type="email" 
                      value={employeeForm.email}
                      onChange={(e) => setEmployeeForm(prev => ({...prev, email: e.target.value}))}
                      placeholder="Enter email address"
                      required
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Phone *</label>
                    <input 
                      type="tel" 
                      value={employeeForm.phone}
                      onChange={(e) => setEmployeeForm(prev => ({...prev, phone: e.target.value}))}
                      placeholder="+91 XXXXX XXXXX"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Personal Email</label>
                    <input 
                      type="email" 
                      value={employeeForm.personalEmail}
                      onChange={(e) => setEmployeeForm(prev => ({...prev, personalEmail: e.target.value}))}
                      placeholder="Enter personal email"
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Date of Birth</label>
                    <input 
                      type="date" 
                      value={employeeForm.dateOfBirth}
                      onChange={(e) => setEmployeeForm(prev => ({...prev, dateOfBirth: e.target.value}))}
                    />
                  </div>
                  <div className="form-group">
                    <label>Gender</label>
                    <select 
                      value={employeeForm.gender}
                      onChange={(e) => setEmployeeForm(prev => ({...prev, gender: e.target.value}))}
                    >
                      <option value="">Select Gender</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Blood Group</label>
                    <select 
                      value={employeeForm.bloodGroup}
                      onChange={(e) => setEmployeeForm(prev => ({...prev, bloodGroup: e.target.value}))}
                    >
                      <option value="">Select Blood Group</option>
                      <option value="A+">A+</option>
                      <option value="A-">A-</option>
                      <option value="B+">B+</option>
                      <option value="B-">B-</option>
                      <option value="AB+">AB+</option>
                      <option value="AB-">AB-</option>
                      <option value="O+">O+</option>
                      <option value="O-">O-</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Marital Status</label>
                    <select 
                      value={employeeForm.maritalStatus}
                      onChange={(e) => setEmployeeForm(prev => ({...prev, maritalStatus: e.target.value}))}
                    >
                      <option value="">Select Status</option>
                      <option value="single">Single</option>
                      <option value="married">Married</option>
                      <option value="divorced">Divorced</option>
                      <option value="widowed">Widowed</option>
                    </select>
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Address</label>
                    <input 
                      type="text" 
                      value={employeeForm.address}
                      onChange={(e) => setEmployeeForm(prev => ({...prev, address: e.target.value}))}
                      placeholder="Enter street address"
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>City</label>
                    <input 
                      type="text" 
                      value={employeeForm.city}
                      onChange={(e) => setEmployeeForm(prev => ({...prev, city: e.target.value}))}
                      placeholder="Enter city"
                    />
                  </div>
                  <div className="form-group">
                    <label>State</label>
                    <input 
                      type="text" 
                      value={employeeForm.state}
                      onChange={(e) => setEmployeeForm(prev => ({...prev, state: e.target.value}))}
                      placeholder="Enter state"
                    />
                  </div>
                </div>
              </div>

              <div className="form-section">
                <h3><Briefcase size={16} /> Employment Details</h3>
                <div className="form-row">
                  <div className="form-group">
                    <label>Department *</label>
                    <select 
                      value={employeeForm.department}
                      onChange={(e) => handleDepartmentChange(e.target.value)}
                      required={employeeForm.hierarchyRole !== 'top_hierarchy'}
                      disabled={employeeForm.hierarchyRole === 'top_hierarchy'}
                    >
                      {employeeForm.hierarchyRole === 'top_hierarchy' ? (
                        <option value="">Top Level (No Department)</option>
                      ) : (
                        <>
                          <option value="">Select Department</option>
                          {departments.map(dept => (
                            <option key={dept} value={dept}>{dept}</option>
                          ))}
                        </>
                      )}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Position *</label>
                    <select 
                      value={employeeForm.position}
                      onChange={(e) => setEmployeeForm(prev => ({...prev, position: e.target.value}))}
                      required
                    >
                      <option value="">Select Position</option>
                      {employeeForm.position && !positions.some(p => p.name === employeeForm.position) && (
                        <option value={employeeForm.position}>{employeeForm.position} (Custom)</option>
                      )}
                      {positions.map(pos => (
                        <option key={pos.id} value={pos.name}>{pos.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Reports To (Auto-assigned)</label>
                    <select 
                      value={employeeForm.reports_to}
                      onChange={(e) => handleReportsToChange(e.target.value)}
                      disabled={true}
                    >
                      {employeeForm.hierarchyRole === 'top_hierarchy' ? (
                        <option value="">No Manager (Top Hierarchy)</option>
                      ) : !employeeForm.department ? (
                        <option value="">Select a department first</option>
                      ) : (
                        <>
                          <option value="">Select Manager</option>
                          {managers.map(mgr => (
                            <option key={mgr.id} value={mgr.id}>
                              {mgr.name} - {mgr.role}{mgr.department_name ? ` (${mgr.department_name})` : ''}
                            </option>
                          ))}
                        </>
                      )}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Hierarchy Role *</label>
                    <select 
                      value={employeeForm.hierarchyRole}
                      onChange={(e) => handleHierarchyRoleChange(e.target.value)}
                      disabled={!employeeForm.department && employeeForm.hierarchyRole !== 'top_hierarchy'}
                    >
                      <option value="employee">Regular Employee</option>
                      {employeeForm.department && (
                        <option value="department_head">Department Head</option>
                      )}
                      <option value="top_hierarchy">Top Hierarchy (CEO)</option>
                    </select>
                  </div>
                </div>
                {hierarchyWarning && (
                  <div className="form-warning" style={{
                    background: '#fff3cd', border: '1px solid #ffc107', borderRadius: '8px',
                    padding: '10px 14px', marginBottom: '16px', color: '#856404', fontSize: '13px',
                    display: 'flex', alignItems: 'flex-start', gap: '8px'
                  }}>
                    <Info size={16} style={{marginTop: '1px', flexShrink: 0}} />
                    <span>{hierarchyWarning}</span>
                  </div>
                )}
                <div className="form-row">
                  <div className="form-group">
                    <label>Salary (Annual) *</label>
                    <input 
                      type="number" 
                      value={employeeForm.salary}
                      onChange={(e) => setEmployeeForm(prev => ({...prev, salary: e.target.value}))}
                      placeholder="Enter annual salary"
                      required
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Joining Date *</label>
                    <input 
                      type="date" 
                      value={employeeForm.joiningDate}
                      onChange={(e) => setEmployeeForm(prev => ({...prev, joiningDate: e.target.value}))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Status</label>
                    {employeeForm.status === 'inactive' ? (
                      <select 
                        value={employeeForm.status}
                        onChange={(e) => setEmployeeForm(prev => ({...prev, status: e.target.value}))}
                      >
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{
                          display: 'inline-block', padding: '4px 10px', borderRadius: '12px', fontSize: '12px', fontWeight: 600,
                          background: employeeForm.status === 'onleave' ? '#fff3cd' : '#d4edda',
                          color: employeeForm.status === 'onleave' ? '#856404' : '#155724',
                          border: `1px solid ${employeeForm.status === 'onleave' ? '#ffeeba' : '#c3e6cb'}`
                        }}>
                          {employeeForm.status === 'onleave' ? 'On Leave' : 'Active'}
                        </span>
                        <span style={{ fontSize: '11px', color: '#6c757d' }}>(auto-computed from leave data)</span>
                        <button type="button" onClick={() => setEmployeeForm(prev => ({...prev, status: 'inactive'}))}
                          style={{ fontSize: '11px', color: '#dc3545', background: 'none', border: '1px solid #dc3545', borderRadius: '4px', padding: '2px 8px', cursor: 'pointer' }}
                        >Mark Inactive</button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="form-section">
                <h3><Phone size={16} /> Emergency Contact</h3>
                <div className="form-row">
                  <div className="form-group">
                    <label>Contact Name</label>
                    <input 
                      type="text" 
                      value={employeeForm.emergencyContactName}
                      onChange={(e) => setEmployeeForm(prev => ({...prev, emergencyContactName: e.target.value}))}
                      placeholder="Emergency contact name"
                    />
                  </div>
                  <div className="form-group">
                    <label>Contact Phone</label>
                    <input 
                      type="tel" 
                      value={employeeForm.emergencyContactPhone}
                      onChange={(e) => setEmployeeForm(prev => ({...prev, emergencyContactPhone: e.target.value}))}
                      placeholder="Emergency contact phone"
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Relationship</label>
                    <select
                      value={employeeForm.emergencyContactRelationship}
                      onChange={(e) => setEmployeeForm(prev => ({...prev, emergencyContactRelationship: e.target.value}))}
                    >
                      <option value="">Select Relationship</option>
                      <option value="Father">Father</option>
                      <option value="Mother">Mother</option>
                      <option value="Wife">Wife</option>
                      <option value="Husband">Husband</option>
                      <option value="Brother">Brother</option>
                      <option value="Sister">Sister</option>
                      <option value="Son">Son</option>
                      <option value="Daughter">Daughter</option>
                      <option value="Friend">Friend</option>
                      <option value="Colleague">Colleague</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
              </div>

              {formError && (
                <div className="form-error-message" style={{
                  background: '#f8d7da', border: '1px solid #f5c6cb', borderRadius: '8px',
                  padding: '10px 14px', marginBottom: '16px', color: '#721c24', fontSize: '13px'
                }}>
                  <span>⚠️ {formError}</span>
                </div>
              )}
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={!!hierarchyWarning}>
                  {editingEmployee ? 'Save Changes' : 'Add Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Employee Modal */}
      {showViewModal && viewingEmployee && (
        <div className="modal-overlay" onClick={() => setShowViewModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Employee Details</h2>
              <button className="modal-close" onClick={() => setShowViewModal(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="employee-profile">
              <div className="profile-header">
                <div className={`profile-avatar ${getAvatarColor(viewingEmployee.name)}`}>
                  {getInitials(viewingEmployee.name)}
                </div>
                <div className="profile-info">
                  <h3>{viewingEmployee.name}</h3>
                  <p>{viewingEmployee.position}</p>
                  <span className={`status-badge ${viewingEmployee.status}`}>
                    {viewingEmployee.status === 'active' ? 'Active' : 
                     viewingEmployee.status === 'onleave' ? 'On Leave' : 'Inactive'}
                  </span>
                </div>
              </div>

              <div className="profile-details">
                <div className="detail-row">
                  <div className="detail-item">
                    <span className="detail-label"><Building2 size={14} /> Department</span>
                    <span className="detail-value">{viewingEmployee.department || 'Top Level (Organization)'}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label"><Calendar size={14} /> Joining Date</span>
                    <span className="detail-value">{formatDate(viewingEmployee.joiningDate)}</span>
                  </div>
                </div>
                <div className="detail-row">
                  <div className="detail-item">
                    <span className="detail-label"><IndianRupee size={14} /> Annual Salary</span>
                    <span className="detail-value">{formatSalary(viewingEmployee.salary)}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label"><User size={14} /> Employee ID</span>
                    <span className="detail-value">{viewingEmployee.employeeId}</span>
                  </div>
                </div>
                <div className="detail-row">
                  <div className="detail-item">
                    <span className="detail-label"><Mail size={14} /> Email</span>
                    <span className="detail-value">{viewingEmployee.email}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label"><Phone size={14} /> Phone</span>
                    <span className="detail-value">{viewingEmployee.phone}</span>
                  </div>
                </div>
                <div className="detail-row">
                  <div className="detail-item">
                    <span className="detail-label"><ChevronRight size={14} /> Reports To</span>
                    <span className="detail-value">{getManagerName(viewingEmployee.reports_to)}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label"><Shield size={14} /> Role Type</span>
                    <span className="detail-value">
                      {!viewingEmployee.reports_to && !viewingEmployee.reporting_manager_id ? (
                        <span className="head-badge" style={{background: '#fef3c7', color: '#92400e'}}>Top Hierarchy (CEO)</span>
                      ) : viewingEmployee.is_department_head ? (
                        <span className="head-badge">Department Head ({viewingEmployee.head_of_department})</span>
                      ) : (
                        <span>Regular Employee</span>
                      )}
                    </span>
                  </div>
                </div>
                {viewingEmployee.address && (
                  <div className="detail-row single">
                    <div className="detail-item">
                      <span className="detail-label"><MapPin size={14} /> Address</span>
                      <span className="detail-value">{viewingEmployee.address}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="profile-actions">
                {canEditEmployee(viewingEmployee.id) && (
                  <button className="btn btn-secondary" onClick={() => {
                    setShowViewModal(false);
                    handleEditEmployee(viewingEmployee);
                  }}>
                    <Edit size={16} />
                    Edit Employee
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Employees;
