import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  Users, 
  Crown, 
  UsersRound,
  Search,
  Plus,
  Eye,
  Edit3,
  X,
  Check,
  GripVertical,
  ArrowRight,
  UserPlus,
  AlertCircle,
  Info
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './Organization.css';

const Organization = () => {
  const { user: authUser, isAdmin, isManager } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [orgStructure, setOrgStructure] = useState(null);
  const [myHierarchy, setMyHierarchy] = useState(null);
  const [myDepartment, setMyDepartment] = useState(null);
  const [currentReportingManager, setCurrentReportingManager] = useState(null);
  const [subordinateIds, setSubordinateIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);
  const [draggedEmployee, setDraggedEmployee] = useState(null);
  const [dragOverDept, setDragOverDept] = useState(null);
  const [dragOverZone, setDragOverZone] = useState(null);
  const [showAddDeptModal, setShowAddDeptModal] = useState(false);
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptDescription, setNewDeptDescription] = useState('');
  const [transferMessage, setTransferMessage] = useState('');
  const [showSetHeadModal, setShowSetHeadModal] = useState(false);
  const [selectedDeptForHead, setSelectedDeptForHead] = useState(null);
  const [eligibleHeads, setEligibleHeads] = useState([]);
  const [loadingEligibleHeads, setLoadingEligibleHeads] = useState(false);

  const fetchOrgStructure = async () => {
    try {
      setLoading(true);
      
      // Fetch full organization structure for everyone (for hierarchy chart)
      const orgResponse = await fetch('http://localhost:5000/api/organization/structure');
      const orgData = await orgResponse.json();
      console.log('Org Structure loaded:', orgData);
      setOrgStructure(orgData);

      // For non-admin users, also fetch their specific department info
      if (authUser && authUser.role_id !== 1) {
        const employeeId = authUser.employee_id;
        console.log('Fetching data for employee:', employeeId);
        
        if (employeeId) {
          // Fetch hierarchy
          const hierarchyResponse = await fetch(`http://localhost:5000/api/organization/my-hierarchy/${employeeId}`);
          const hierarchyData = await hierarchyResponse.json();
          setMyHierarchy(hierarchyData.hierarchy || []);
          setSubordinateIds(hierarchyData.subordinate_ids || []);

          // Find user's department from org structure
          const employeesResponse = await fetch('http://localhost:5000/api/employees');
          const employees = await employeesResponse.json();
          const myEmployee = employees.find(e => e.id === employeeId);
          
          if (myEmployee) {
            console.log('My Employee:', myEmployee);
            // Find the department card for this employee
            const userDept = orgData.departments?.find(d => d.id === myEmployee.department_id);
            console.log('My Department:', userDept);
            setMyDepartment(userDept || null);
            
            // Find current reporting manager
            if (myEmployee.reporting_manager_id) {
              const manager = employees.find(e => e.id === myEmployee.reporting_manager_id);
              console.log('My Manager:', manager);
              setCurrentReportingManager(manager || null);
            }
          }
        }
      }
    } catch (error) {
      console.error('Error fetching organization structure:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authUser) {
      fetchOrgStructure();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser]);

  // Check if current user can edit an employee
  const canEditEmployee = (employeeId) => {
    if (isAdmin()) return true;
    return subordinateIds.includes(employeeId);
  };

  function getDepartmentColor(dept) {
    const colors = {
      'Engineering': 'blue',
      'Human Resources': 'purple',
      'Product': 'green',
      'Design': 'pink',
      'Marketing': 'teal',
      'Finance': 'orange',
      'Operations': 'yellow'
    };
    return colors[dept] || 'gray';
  }

  const getInitials = (name) => {
    if (!name) return '??';
    const parts = name.split(' ');
    return `${parts[0]?.[0] || ''}${parts[1]?.[0] || ''}`.toUpperCase();
  };

  // Drag and Drop handlers
  const handleDragStart = (e, employee, sourceDeptId) => {
    setDraggedEmployee({ ...employee, sourceDeptId });
    e.dataTransfer.effectAllowed = 'move';
    e.target.classList.add('dragging');
  };

  const handleDragEnd = (e) => {
    e.target.classList.remove('dragging');
    setDraggedEmployee(null);
    setDragOverDept(null);
    setDragOverZone(null);
  };

  const handleDragOverZone = (e, deptId, zone) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverDept(deptId);
    setDragOverZone(zone);
  };

  const handleDragLeaveZone = (e) => {
    if (e.currentTarget && !e.currentTarget.contains(e.relatedTarget)) {
      setDragOverDept(null);
      setDragOverZone(null);
    }
  };

  // Drop on Department Head zone → set as department head
  const handleDropAsHead = async (e, targetDeptId) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverDept(null);
    setDragOverZone(null);

    if (!draggedEmployee) {
      return;
    }

    const targetDept = departments.find(d => d.id === targetDeptId);

    try {
      const response = await fetch(`http://localhost:5000/api/departments/${targetDeptId}/set-head`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employee_id: draggedEmployee.id })
      });

      if (response.ok) {
        setTransferMessage(`${draggedEmployee.name} is now head of ${targetDept.name}`);
        setTimeout(() => setTransferMessage(''), 3000);
        fetchOrgStructure();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to set as department head');
      }
    } catch (error) {
      console.error('Error setting department head:', error);
      alert('Failed to set as department head');
    }

    setDraggedEmployee(null);
  };

  // Drop on Team Members zone → transfer as regular member
  const handleDrop = async (e, targetDeptId) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverDept(null);
    setDragOverZone(null);
    
    if (!draggedEmployee || draggedEmployee.sourceDeptId === targetDeptId) {
      setDraggedEmployee(null);
      return;
    }

    const targetDept = departments.find(d => d.id === targetDeptId);
    const newReportsTo = targetDept?.head?.id || null;

    try {
      const response = await fetch(`http://localhost:5000/api/employees/${draggedEmployee.id}/transfer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          department_id: targetDeptId,
          new_reports_to: newReportsTo
        })
      });

      if (response.ok) {
        setTransferMessage(`${draggedEmployee.name} transferred to ${targetDept.name}`);
        setTimeout(() => setTransferMessage(''), 3000);
        fetchOrgStructure();
      } else {
        const error = await response.json();
        alert(error.error || 'Transfer failed');
      }
    } catch (error) {
      console.error('Error transferring employee:', error);
      alert('Failed to transfer employee');
    }

    setDraggedEmployee(null);
  };

  const handleAddDepartment = async () => {
    if (!newDeptName.trim()) {
      alert('Please enter a department name');
      return;
    }

    try {
      const response = await fetch('http://localhost:5000/api/departments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newDeptName,
          description: newDeptDescription
        })
      });

      if (response.ok) {
        setShowAddDeptModal(false);
        setNewDeptName('');
        setNewDeptDescription('');
        fetchOrgStructure();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to create department');
      }
    } catch (error) {
      console.error('Error creating department:', error);
      alert('Failed to create department');
    }
  };

  const handleSetDepartmentHead = async (employeeId) => {
    if (!selectedDeptForHead) return;

    try {
      const response = await fetch(`http://localhost:5000/api/departments/${selectedDeptForHead.id}/set-head`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employee_id: employeeId })
      });

      if (response.ok) {
        const emp = eligibleHeads.find(e => e.id === employeeId);
        setTransferMessage(`${emp?.name || 'Employee'} is now head of ${selectedDeptForHead.name}`);
        setTimeout(() => setTransferMessage(''), 3000);
        setShowSetHeadModal(false);
        setSelectedDeptForHead(null);
        setEligibleHeads([]);
        fetchOrgStructure();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to set department head');
      }
    } catch (error) {
      console.error('Error setting department head:', error);
      alert('Failed to set department head');
    }
  };

  const openSetHeadModal = async (dept) => {
    setSelectedDeptForHead(dept);
    setShowSetHeadModal(true);
    setLoadingEligibleHeads(true);
    
    try {
      const response = await fetch(`http://localhost:5000/api/departments/${dept.id}/eligible-heads`);
      const data = await response.json();
      setEligibleHeads(data);
    } catch (error) {
      console.error('Error fetching eligible heads:', error);
      setEligibleHeads([]);
    } finally {
      setLoadingEligibleHeads(false);
    }
  };

  // For Admin view
  const departments = orgStructure?.departments || [];
  const topLevel = orgStructure?.topLevel || [];

  // Build stats based on role
  const buildStats = () => {
    if (isAdmin()) {
      return [
        { title: 'Total Departments', value: departments.length.toString(), icon: Building2, iconColor: 'blue' },
        { title: 'Total Employees', value: (orgStructure?.totalEmployees || 0).toString(), icon: Users, iconColor: 'orange' },
        { title: 'Top Leadership', value: topLevel.length.toString(), subtitle: topLevel.length > 0 ? topLevel.map(l => l.role).join(', ') : '-', icon: Crown, iconColor: 'green' },
        { title: 'Average Team Size', value: departments.length ? Math.round((orgStructure?.totalEmployees || 0) / departments.length).toString() : '0', subtitle: 'employees per dept', icon: UsersRound, iconColor: 'pink' }
      ];
    } else {
      // Manager/Employee view - show their department info
      const deptName = myDepartment?.name || 'Not Assigned';
      const teamSize = myDepartment?.employeeCount || 0;
      const hasHead = !!myDepartment?.head;
      const reportingTo = currentReportingManager?.first_name 
        ? `${currentReportingManager.first_name} ${currentReportingManager.last_name}` 
        : (topLevel.length > 0 ? topLevel[0].name : 'Top Level');
      
      return [
        { title: 'My Department', value: deptName, icon: Building2, iconColor: 'blue' },
        { title: 'Team Size', value: teamSize.toString(), subtitle: 'colleagues', icon: Users, iconColor: 'green' },
        { title: 'Reports To', value: reportingTo, subtitle: hasHead ? 'Department Head' : 'Upper Management', icon: Crown, iconColor: 'orange' }
      ];
    }
  };

  const stats = buildStats();

  const filteredDepartments = departments.filter(dept =>
    dept.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (dept.head?.name || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Recursive component to render hierarchy tree (for managers)
  const renderHierarchyNode = (node, level = 0) => {
    if (!node || !node.id) return null;
    
    const isSelf = node.id === authUser?.employee_id;
    const canEdit = node.can_edit || subordinateIds.includes(node.id);
    
    return (
      <div key={node.id} className={`hierarchy-node level-${level} ${isSelf ? 'is-self' : ''} ${canEdit ? 'can-edit' : ''}`}>
        <div className={`hierarchy-person ${isSelf ? 'is-me' : ''} ${node.can_edit === false && !isSelf ? 'is-superior' : ''}`}>
          <div className="person-avatar" style={{ backgroundColor: `var(--${node.avatar_color || 'blue'})` }}>
            {getInitials(node.name)}
          </div>
          <div className="person-info">
            <span className="person-name">
              {node.name || 'Unknown'}
            </span>
            <span className="person-role">{node.role || 'No Role'}</span>
            {node.department && <span className="person-dept">{node.department}</span>}
          </div>
          {node.status === 'onleave' && node.leave_info && (
            <span className="status-badge onleave" title={node.leave_info.leave_type}>On Leave</span>
          )}
        </div>
        {node.directReports && node.directReports.length > 0 && (
          <div className="hierarchy-children">
            {node.directReports.map(child => renderHierarchyNode(child, level + 1))}
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return <div className="organization-page loading">Loading...</div>;
  }

  return (
    <div className="organization-page">
      {/* Transfer Message */}
      {transferMessage && (
        <div className="transfer-toast">
          <Check size={18} />
          {transferMessage}
        </div>
      )}

      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1>{isAdmin() ? 'Organization Structure' : 'My Team Hierarchy'}</h1>
          <p>{isAdmin() ? 'Manage departments and organizational hierarchy' : 'View your team structure and manage direct reports'}</p>
        </div>
        <div className="header-actions">
          {isAdmin() && (
            <button className="btn btn-secondary" onClick={() => setShowAddDeptModal(true)}>
              <Plus size={18} />
              Add Department
            </button>
          )}
          {(isAdmin() || subordinateIds.length > 0) && (
            <button 
              className={`btn ${editMode ? 'btn-success' : 'btn-primary'}`}
              onClick={() => setEditMode(!editMode)}
            >
              {editMode ? (
                <>
                  <Check size={18} />
                  Done Editing
                </>
              ) : (
                <>
                  <Edit3 size={18} />
                  {isAdmin() ? 'Edit Structure' : 'Edit My Team'}
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Manager Info Banner */}
      {!isAdmin() && (
        <div className="manager-info-banner">
          <Info size={18} />
          <span>You are viewing your team hierarchy. You can manage employees who report to you.</span>
        </div>
      )}

      {/* Edit Mode Banner */}
      {editMode && isAdmin() && (
        <div className="edit-mode-banner">
          <GripVertical size={20} />
          <span><strong>Edit Mode Active:</strong> Drag employees to the <strong>Department Head</strong> section to set as head, or to the <strong>Team Members</strong> section to transfer as a member.</span>
        </div>
      )}

      {/* Stats Cards */}
      <div className="stats-grid">
        {stats.map((stat, index) => (
          <div className="stat-card" key={index}>
            <div className="stat-info">
              <h3>{stat.title}</h3>
              <div className="stat-value">{stat.value}</div>
              {stat.subtitle && (
                <span className="stat-subtitle">{stat.subtitle}</span>
              )}
            </div>
            <div className={`stat-icon ${stat.iconColor}`}>
              <stat.icon size={22} />
            </div>
          </div>
        ))}
      </div>

      {/* Search - Only for Admin */}
      {isAdmin() && (
        <div className="search-section">
          <div className="search-input-wrapper">
            <Search size={18} className="search-icon" />
            <input
              type="text"
              placeholder="Search departments..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      )}

      {/* Organization Hierarchy - Shown to everyone */}
      <div className="card org-hierarchy-card">
        <div className="card-header">
          <h2>Organization Hierarchy</h2>
          <p>Visual representation of company structure</p>
        </div>

        {/* Organization Chart - Visible to all roles */}
        <div className="org-chart">
          {/* Top Level Leaders */}
          <div className="org-level ceo-level">
            {topLevel.length > 0 ? (
              topLevel.map((leader, idx) => (
                <div key={idx} className="org-node ceo">
                  <div className="node-avatar" style={{ backgroundColor: `var(--${leader.avatar_color || 'blue'})` }}>
                    {getInitials(leader.name)}
                  </div>
                  <div className="node-title">{leader.name}</div>
                  <div className="node-subtitle">{leader.role}</div>
                </div>
              ))
            ) : (
              <div className="org-node ceo empty">
                <div className="node-title">No Top Leadership</div>
                <div className="node-subtitle">Assign someone as top level (no reporting manager)</div>
              </div>
            )}
          </div>

          {/* Connecting Line */}
          {departments.length > 0 && (
            <>
              <div className="org-connector vertical"></div>
              <div className="org-connector horizontal"></div>
            </>
          )}

          {/* Departments - For non-admin, highlight their department */}
          <div className="org-level departments-level">
            {departments.map((dept, index) => {
              const isMyDept = !isAdmin() && myDepartment?.id === dept.id;
              return (
                <div 
                  key={index} 
                  className={`org-node department ${getDepartmentColor(dept.name)} ${!dept.head ? 'no-head' : ''} ${isMyDept ? 'my-department' : ''}`}
                >
                  <div className="node-title">{dept.name}</div>
                  <div className={`node-head ${!dept.head ? 'not-assigned' : ''}`}>
                    {dept.head?.name || '⚠ Not Assigned'}
                  </div>
                  <div className="node-count">{dept.employeeCount} employees</div>
                  {isMyDept && <div className="my-dept-badge">Your Department</div>}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Current Reporting Manager Banner - For non-admin when department has no head */}
      {!isAdmin() && myDepartment && !myDepartment.head && currentReportingManager && (
        <div className="reporting-manager-banner">
          <Info size={18} />
          <span>
            <strong>Your department currently has no assigned head.</strong> You are reporting to{' '}
            <strong>{currentReportingManager.first_name} {currentReportingManager.last_name}</strong>{' '}
            ({currentReportingManager.position || 'Upper Management'}).
          </span>
        </div>
      )}

      {/* My Team Hierarchy - For Manager/Employee */}
      {!isAdmin() && myHierarchy && isManager() && (
        <div className="card org-hierarchy-card">
          <div className="card-header">
            <h2>Your Team Hierarchy</h2>
            <p>You and your direct reports</p>
          </div>
          <div className="my-hierarchy-tree">
            {myHierarchy.map(node => renderHierarchyNode(node, 0))}
            {myHierarchy.length === 0 && (
              <div className="no-hierarchy-message">
                <Info size={24} />
                <p>No team members found. Your hierarchy will appear here.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* My Department Card - For non-admin users */}
      {!isAdmin() && myDepartment && (
        <div className="card my-department-card">
          <div className="card-header">
            <h2>My Department</h2>
            <p>Your team details</p>
          </div>
          <div className="department-card single-view">
            <div className="department-card-header">
              <div className={`dept-icon ${getDepartmentColor(myDepartment.name)}`}>
                <Building2 size={20} />
              </div>
              <div>
                <h3>{myDepartment.name}</h3>
                <span className="member-count">{myDepartment.employeeCount} members</span>
              </div>
            </div>
            
            <div className={`department-head-section ${!myDepartment.head ? 'no-head' : ''}`}>
              <span className="head-label">Department Head</span>
              {myDepartment.head ? (
                <div className="head-info">
                  <div className={`head-avatar ${myDepartment.head.avatar_color || 'blue'}`}>
                    {getInitials(myDepartment.head.name)}
                  </div>
                  <div>
                    <strong>{myDepartment.head.name}</strong>
                    <span className="head-role">{myDepartment.head.role}</span>
                  </div>
                </div>
              ) : (
                <div className="head-info not-assigned">
                  <div className="head-avatar empty">
                    <AlertCircle size={20} />
                  </div>
                  <div>
                    <strong className="text-danger">Not Assigned</strong>
                    <span className="head-role">
                      Current Reporting Manager: {currentReportingManager 
                        ? `${currentReportingManager.first_name} ${currentReportingManager.last_name}` 
                        : 'Top Level'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="department-members">
              <span className="members-label">Team Members ({myDepartment.employees?.length || 0})</span>
              <div className="members-list">
                {(!myDepartment.employees || myDepartment.employees.length === 0) ? (
                  <div className="no-members">
                    <span>No team members</span>
                  </div>
                ) : (
                  myDepartment.employees.map((emp, idx) => {
                    const isMe = emp.id === authUser?.employee_id;
                    return (
                      <div 
                        key={idx} 
                        className={`member-item ${myDepartment.head?.id === emp.id ? 'is-head' : ''} ${isMe ? 'is-me' : ''}`}
                      >
                        <div className={`member-avatar ${emp.avatar_color || 'blue'}`}>
                          {getInitials(emp.name)}
                        </div>
                        <div className="member-info">
                          <span className="member-name">{emp.name} {isMe && '(You)'}</span>
                          <span className="member-role">{emp.role}</span>
                        </div>
                        {myDepartment.head?.id === emp.id && (
                          <span className="head-badge">HEAD</span>
                        )}
                        <span className="member-status active"></span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Department Cards with Employees - Admin Only */}
      {isAdmin() && (
      <div className="departments-grid">
        {filteredDepartments.map((dept, index) => (
          <div 
            className={`department-card ${editMode ? 'edit-mode' : ''} ${dragOverDept === dept.id ? 'drag-over' : ''}`}
            key={index}
          >
            <div className="department-card-header">
              <div className={`dept-icon ${getDepartmentColor(dept.name)}`}>
                <Building2 size={20} />
              </div>
              <div>
                <h3>{dept.name}</h3>
                <span className="member-count">{dept.employeeCount} members</span>
              </div>

            </div>
            
            <div 
              className={`department-head-section ${!dept.head ? 'no-head' : ''} ${editMode && dragOverDept === dept.id && dragOverZone === 'head' ? 'drop-zone-active' : ''}`}
              onDragOver={(e) => editMode && handleDragOverZone(e, dept.id, 'head')}
              onDragLeave={handleDragLeaveZone}
              onDrop={(e) => editMode && handleDropAsHead(e, dept.id)}
            >
              {editMode && dragOverDept === dept.id && dragOverZone === 'head' && (
                <div className="drop-zone-indicator head">
                  <Crown size={14} /> Drop to set as Department Head
                </div>
              )}
              <div className="head-label-row">
                <span className="head-label">Department Head</span>
                {editMode && (
                  <button 
                    className="change-head-btn"
                    onClick={() => openSetHeadModal(dept)}
                    title="Change Department Head"
                  >
                    <Edit3 size={14} />
                  </button>
                )}
              </div>
              {dept.head ? (
                <div className="head-info">
                  <div className={`head-avatar ${dept.head.avatar_color || 'blue'}`}>
                    {getInitials(dept.head.name)}
                  </div>
                  <div>
                    <strong>{dept.head.name}</strong>
                    <span className="head-role">{dept.head.role}</span>
                  </div>
                </div>
              ) : (
                <div className="head-info not-assigned">
                  <div className="head-avatar empty">
                    <AlertCircle size={20} />
                  </div>
                  <div>
                    <strong className="text-danger">Not Assigned</strong>
                    <span className="head-role">Click edit to assign a head</span>
                  </div>
                </div>
              )}
            </div>

            <div 
              className={`department-members ${editMode && dragOverDept === dept.id && dragOverZone === 'members' ? 'drop-zone-active' : ''}`}
              onDragOver={(e) => editMode && handleDragOverZone(e, dept.id, 'members')}
              onDragLeave={handleDragLeaveZone}
              onDrop={(e) => editMode && handleDrop(e, dept.id)}
            >
              {editMode && dragOverDept === dept.id && dragOverZone === 'members' && (
                <div className="drop-zone-indicator member">
                  <UserPlus size={14} /> Drop to add as Team Member
                </div>
              )}
              <span className="members-label">Team Members ({dept.employees.length})</span>
              <div className="members-list">
                {dept.employees.length === 0 ? (
                  <div className="no-members">
                    <span>No team members</span>
                  </div>
                ) : (
                  dept.employees.map((emp, idx) => (
                    <div 
                      key={idx} 
                      className={`member-item ${editMode ? 'draggable' : ''} ${dept.head?.id === emp.id ? 'is-head' : ''}`}
                      draggable={editMode}
                      onDragStart={(e) => editMode && handleDragStart(e, emp, dept.id)}
                      onDragEnd={handleDragEnd}
                    >
                      {editMode && (
                        <GripVertical size={14} className="drag-handle" />
                      )}
                    <div className={`member-avatar ${emp.avatar_color || 'blue'}`}>
                      {getInitials(emp.name)}
                    </div>
                    <div className="member-info">
                      <span className="member-name">{emp.name}</span>
                      <span className="member-role">{emp.role}</span>
                    </div>
                    {dept.head?.id === emp.id && (
                      <span className="head-badge">HEAD</span>
                    )}
                    <span className="member-status active"></span>
                  </div>
                ))
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      )}

      {/* Add Department Modal - Admin Only */}
      {showAddDeptModal && (
        <div className="modal-overlay" onClick={() => setShowAddDeptModal(false)}>
          <div className="modal-content small" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Add New Department</h2>
              <button className="modal-close" onClick={() => setShowAddDeptModal(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="form-group">
              <label>Department Name *</label>
              <input
                type="text"
                value={newDeptName}
                onChange={(e) => setNewDeptName(e.target.value)}
                placeholder="e.g., Engineering, Marketing"
              />
            </div>
            <div className="form-group">
              <label>Description</label>
              <textarea
                value={newDeptDescription}
                onChange={(e) => setNewDeptDescription(e.target.value)}
                placeholder="Brief description of the department"
                rows={3}
              />
            </div>
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setShowAddDeptModal(false)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleAddDepartment}>
                <Plus size={16} />
                Create Department
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Set Department Head Modal */}
      {showSetHeadModal && selectedDeptForHead && (
        <div className="modal-overlay" onClick={() => setShowSetHeadModal(false)}>
          <div className="modal-content small" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Set Department Head</h2>
              <button className="modal-close" onClick={() => setShowSetHeadModal(false)}>
                <X size={20} />
              </button>
            </div>
            <p className="modal-subtitle">
              Select an employee to be the head of <strong>{selectedDeptForHead.name}</strong>
            </p>
            
            {loadingEligibleHeads ? (
              <div className="loading-message">Loading eligible employees...</div>
            ) : eligibleHeads.length === 0 ? (
              <div className="no-employees-message">
                <AlertCircle size={40} />
                <p>No eligible employees available.</p>
                <span>All employees are either top-level executives or already heads of other departments.</span>
              </div>
            ) : (
              <div className="employee-select-list">
                {eligibleHeads.map((emp, idx) => (
                  <div 
                    key={idx}
                    className={`employee-select-item ${emp.is_current_head ? 'current-head' : ''}`}
                    onClick={() => handleSetDepartmentHead(emp.id)}
                  >
                    <div className={`member-avatar ${emp.avatar_color || 'blue'}`}>
                      {getInitials(emp.name)}
                    </div>
                    <div className="member-info">
                      <span className="member-name">{emp.name}</span>
                      <span className="member-role">{emp.role}</span>
                      {!emp.is_in_department && emp.department_name && (
                        <span className="member-dept-badge">From {emp.department_name}</span>
                      )}
                    </div>
                    {emp.is_current_head && (
                      <span className="current-head-badge">Current Head</span>
                    )}
                    <UserPlus size={18} className="select-icon" />
                  </div>
                ))}
              </div>
            )}
            
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setShowSetHeadModal(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Organization;
