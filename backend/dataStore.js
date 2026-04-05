// MongoDB-backed data store for HRMS
// Maintains the same store.data / store.save() / store.reset() interface
// so server.js requires minimal changes (just awaiting initialization).

const { MongoClient } = require('mongodb');

// ===================================================================
// INITIAL SEED DATA
// ===================================================================
const initialData = {
  positions: [
    { id: 1, name: 'CEO', level: 1, department: null, description: 'Chief Executive Officer' },
    { id: 2, name: 'CTO', level: 2, department: 'Engineering', description: 'Chief Technology Officer' },
    { id: 3, name: 'CFO', level: 2, department: 'Finance', description: 'Chief Financial Officer' },
    { id: 4, name: 'COO', level: 2, department: 'Operations', description: 'Chief Operating Officer' },
    { id: 5, name: 'HR Director', level: 2, department: 'Human Resources', description: 'Head of Human Resources' },
    { id: 6, name: 'Engineering Manager', level: 3, department: 'Engineering', description: 'Engineering Team Manager' },
    { id: 7, name: 'Product Manager', level: 3, department: 'Product', description: 'Product Management' },
    { id: 8, name: 'HR Manager', level: 3, department: 'Human Resources', description: 'HR Operations Manager' },
    { id: 9, name: 'Marketing Head', level: 3, department: 'Marketing', description: 'Marketing Department Head' },
    { id: 10, name: 'Lead Designer', level: 3, department: 'Design', description: 'Design Team Lead' },
    { id: 11, name: 'Tech Lead', level: 4, department: 'Engineering', description: 'Technical Team Lead' },
    { id: 12, name: 'Senior Developer', level: 4, department: 'Engineering', description: 'Senior Software Developer' },
    { id: 13, name: 'Senior Designer', level: 4, department: 'Design', description: 'Senior UI/UX Designer' },
    { id: 14, name: 'Full Stack Developer', level: 5, department: 'Engineering', description: 'Full Stack Software Developer' },
    { id: 15, name: 'Frontend Developer', level: 5, department: 'Engineering', description: 'Frontend Developer' },
    { id: 16, name: 'Backend Developer', level: 5, department: 'Engineering', description: 'Backend Developer' },
    { id: 17, name: 'DevOps Engineer', level: 5, department: 'Engineering', description: 'DevOps/Infrastructure Engineer' },
    { id: 18, name: 'QA Engineer', level: 5, department: 'Engineering', description: 'Quality Assurance Engineer' },
    { id: 19, name: 'UI Designer', level: 5, department: 'Design', description: 'UI Designer' },
    { id: 20, name: 'UX Designer', level: 5, department: 'Design', description: 'UX Designer' },
    { id: 21, name: 'Junior Developer', level: 6, department: 'Engineering', description: 'Junior Software Developer' },
    { id: 22, name: 'Intern', level: 7, department: null, description: 'Intern' },
    { id: 23, name: 'HR Executive', level: 5, department: 'Human Resources', description: 'HR Executive' },
    { id: 24, name: 'Marketing Manager', level: 4, department: 'Marketing', description: 'Marketing Manager' },
    { id: 25, name: 'Marketing Executive', level: 5, department: 'Marketing', description: 'Marketing Executive' },
    { id: 26, name: 'Finance Manager', level: 3, department: 'Finance', description: 'Finance Manager' },
    { id: 27, name: 'Accountant', level: 5, department: 'Finance', description: 'Accountant' },
    { id: 28, name: 'Business Analyst', level: 4, department: 'Product', description: 'Business Analyst' },
    { id: 29, name: 'Data Analyst', level: 5, department: 'Product', description: 'Data Analyst' },
    { id: 30, name: 'Project Manager', level: 4, department: null, description: 'Project Manager' }
  ],
  departments: [
    { id: 1, name: 'Engineering', description: 'Software development and AI operations', head_id: 2 },
    { id: 2, name: 'Human Resources', description: 'Employee relations and talent management', head_id: 4 },
    { id: 3, name: 'Product', description: 'Product management and strategy', head_id: 3 },
    { id: 4, name: 'Design', description: 'UI/UX Design and creative services', head_id: 6 },
    { id: 5, name: 'Marketing', description: 'Marketing, sales and brand management', head_id: 8 }
  ],
  employees: [
    {
      id: 1, employee_id: 'DB001', first_name: 'Rajesh', last_name: 'Kumar',
      email: 'rajesh.kumar@dreambot.com', phone: '+919876543210',
      department_id: 1, position_id: 1, role: 'CEO', reports_to: null,
      status: 'active', joining_date: '2022-01-10', avatar_color: 'blue', salary: 150000,
      gender: 'male', marital_status: 'married',
      date_of_birth: '1978-05-14',
      personal_email: 'rajesh.kumar.personal@gmail.com',
      address: '42, MG Road, Indiranagar', city: 'Bangalore', state: 'Karnataka', zip_code: '560038', country: 'India',
      blood_group: 'B+',
      emergency_contact_name: 'Sunita Kumar', emergency_contact_phone: '+919845001234', emergency_contact_relationship: 'Wife'
    },
    {
      id: 2, employee_id: 'DB002', first_name: 'Priya', last_name: 'Sharma',
      email: 'priya.sharma@dreambot.com', phone: '+919876543211',
      department_id: 1, position_id: 2, role: 'CTO', reports_to: 1,
      status: 'active', joining_date: '2022-03-15', avatar_color: 'purple', salary: 95000,
      gender: 'female', marital_status: 'married',
      date_of_birth: '1985-09-22',
      personal_email: 'priya.sharma.personal@gmail.com',
      address: '15, Koramangala 4th Block', city: 'Bangalore', state: 'Karnataka', zip_code: '560034', country: 'India',
      blood_group: 'A+',
      emergency_contact_name: 'Rohit Sharma', emergency_contact_phone: '+919845002345', emergency_contact_relationship: 'Husband'
    },
    {
      id: 3, employee_id: 'DB003', first_name: 'Amit', last_name: 'Patel',
      email: 'amit.patel@dreambot.com', phone: '+919876543212',
      department_id: 3, position_id: 7, role: 'Product Manager', reports_to: 1,
      status: 'active', joining_date: '2022-02-01', avatar_color: 'green', salary: 120000,
      gender: 'male', marital_status: 'married',
      date_of_birth: '1982-03-08',
      personal_email: 'amit.patel.personal@gmail.com',
      address: '88, Satellite Road, Bodakdev', city: 'Ahmedabad', state: 'Gujarat', zip_code: '380015', country: 'India',
      blood_group: 'O+',
      emergency_contact_name: 'Neha Patel', emergency_contact_phone: '+919845003456', emergency_contact_relationship: 'Wife'
    },
    {
      id: 4, employee_id: 'DB004', first_name: 'Sneha', last_name: 'Reddy',
      email: 'sneha.reddy@dreambot.com', phone: '+919876543213',
      department_id: 2, position_id: 8, role: 'HR Manager', reports_to: 1,
      status: 'active', joining_date: '2022-04-20', avatar_color: 'pink', salary: 85000,
      gender: 'female', marital_status: 'married',
      date_of_birth: '1987-11-30',
      personal_email: 'sneha.reddy.personal@gmail.com',
      address: '7, Banjara Hills, Road No. 12', city: 'Hyderabad', state: 'Telangana', zip_code: '500034', country: 'India',
      blood_group: 'AB+',
      emergency_contact_name: 'Suresh Reddy', emergency_contact_phone: '+919845004567', emergency_contact_relationship: 'Husband'
    },
    {
      id: 5, employee_id: 'DB005', first_name: 'Vikram', last_name: 'Singh',
      email: 'vikram.singh@dreambot.com', phone: '+919876543214',
      department_id: 1, position_id: 14, role: 'Full Stack Developer', reports_to: 2,
      status: 'active', joining_date: '2023-01-05', avatar_color: 'orange', salary: 75000,
      gender: 'male', marital_status: 'single',
      date_of_birth: '1996-07-19',
      personal_email: 'vikram.singh.personal@gmail.com',
      address: '23, Sector 18, Noida', city: 'Noida', state: 'Uttar Pradesh', zip_code: '201301', country: 'India',
      blood_group: 'B-',
      emergency_contact_name: 'Harinder Singh', emergency_contact_phone: '+919845005678', emergency_contact_relationship: 'Father'
    },
    {
      id: 6, employee_id: 'DB006', first_name: 'Ananya', last_name: 'Gupta',
      email: 'ananya.gupta@dreambot.com', phone: '+919876543215',
      department_id: 4, position_id: 10, role: 'Lead Designer', reports_to: 1,
      status: 'active', joining_date: '2022-06-10', avatar_color: 'teal', salary: 90000,
      gender: 'female', marital_status: 'single',
      date_of_birth: '1993-02-25',
      personal_email: 'ananya.gupta.personal@gmail.com',
      address: '5, Defence Colony, Block B', city: 'New Delhi', state: 'Delhi', zip_code: '110024', country: 'India',
      blood_group: 'A-',
      emergency_contact_name: 'Rajeev Gupta', emergency_contact_phone: '+919845006789', emergency_contact_relationship: 'Father'
    },
    {
      id: 7, employee_id: 'DB007', first_name: 'Karthik', last_name: 'Iyer',
      email: 'karthik.iyer@dreambot.com', phone: '+919876543216',
      department_id: 1, position_id: 17, role: 'DevOps Engineer', reports_to: 2,
      status: 'active', joining_date: '2023-03-01', avatar_color: 'blue', salary: 85000,
      gender: 'male', marital_status: 'married',
      date_of_birth: '1990-12-05',
      personal_email: 'karthik.iyer.personal@gmail.com',
      address: '11, T. Nagar, Pondy Bazaar', city: 'Chennai', state: 'Tamil Nadu', zip_code: '600017', country: 'India',
      blood_group: 'O-',
      emergency_contact_name: 'Lakshmi Iyer', emergency_contact_phone: '+919845007890', emergency_contact_relationship: 'Wife'
    },
    {
      id: 8, employee_id: 'DB008', first_name: 'Meera', last_name: 'Nair',
      email: 'meera.nair@dreambot.com', phone: '+919876543217',
      department_id: 5, position_id: 9, role: 'Marketing Head', reports_to: 1,
      status: 'active', joining_date: '2022-08-15', avatar_color: 'purple', salary: 100000,
      gender: 'female', marital_status: 'married',
      date_of_birth: '1984-06-18',
      personal_email: 'meera.nair.personal@gmail.com',
      address: '3, Panampilly Nagar, MG Road', city: 'Kochi', state: 'Kerala', zip_code: '682036', country: 'India',
      blood_group: 'B+',
      emergency_contact_name: 'Arun Nair', emergency_contact_phone: '+919845008901', emergency_contact_relationship: 'Husband'
    },
    {
      id: 9, employee_id: 'DB009', first_name: 'Arjun', last_name: 'Menon',
      email: 'arjun.menon@dreambot.com', phone: '+919876543218',
      department_id: 1, position_id: 21, role: 'Junior Developer', reports_to: 2,
      status: 'active', joining_date: '2024-01-10', avatar_color: 'green', salary: 55000,
      gender: 'male', marital_status: 'single',
      date_of_birth: '2000-04-11',
      personal_email: 'arjun.menon.personal@gmail.com',
      address: '19, Jayanagar 9th Block', city: 'Bangalore', state: 'Karnataka', zip_code: '560069', country: 'India',
      blood_group: 'AB-',
      emergency_contact_name: 'Ravi Menon', emergency_contact_phone: '+919845009012', emergency_contact_relationship: 'Father'
    },
    {
      id: 10, employee_id: 'DB010', first_name: 'Divya', last_name: 'Krishnan',
      email: 'divya.krishnan@dreambot.com', phone: '+919876543219',
      department_id: 4, position_id: 19, role: 'UI Designer', reports_to: 6,
      status: 'active', joining_date: '2024-06-01', avatar_color: 'pink', salary: 60000,
      gender: 'female', marital_status: 'single',
      date_of_birth: '1999-08-27',
      personal_email: 'divya.krishnan.personal@gmail.com',
      address: '8, Anna Nagar, 3rd Street', city: 'Chennai', state: 'Tamil Nadu', zip_code: '600040', country: 'India',
      blood_group: 'A+',
      emergency_contact_name: 'Suresh Krishnan', emergency_contact_phone: '+919845010123', emergency_contact_relationship: 'Father'
    }
  ],
  roles: [
    { id: 1, name: 'Admin', description: 'Full system access - Can manage all employees, departments, payroll, settings. CTO and HR have this role.', permissions: ['all'] },
    { id: 2, name: 'Manager', description: 'Team management - Can view and manage employees under them, approve leaves, view reports.', permissions: ['view_employees', 'edit_employees', 'approve_leave', 'view_reports', 'manage_attendance', 'view_payroll'] },
    { id: 3, name: 'Employee', description: 'Basic access - Can view own profile, apply for leave, view attendance and payslip.', permissions: ['view_profile', 'apply_leave', 'view_attendance', 'view_payslip'] }
  ],
  users: [
    { id: 1, employee_id: 1, username: 'rajesh.kumar', email: 'rajesh.kumar@dreambot.com', password: 'password123', role_id: 1, status: 'active', last_login: '2026-03-21T08:30:00', created_at: '2022-01-10' },
    { id: 2, employee_id: 2, username: 'priya.sharma', email: 'priya.sharma@dreambot.com', password: 'password123', role_id: 2, status: 'active', last_login: '2026-03-21T09:00:00', created_at: '2022-03-15' },
    { id: 3, employee_id: 3, username: 'amit.patel', email: 'amit.patel@dreambot.com', password: 'password123', role_id: 2, status: 'active', last_login: '2026-03-20T10:15:00', created_at: '2022-02-01' },
    { id: 4, employee_id: 4, username: 'sneha.reddy', email: 'sneha.reddy@dreambot.com', password: 'password123', role_id: 1, status: 'active', last_login: '2026-03-21T08:45:00', created_at: '2022-04-20' },
    { id: 5, employee_id: 5, username: 'vikram.singh', email: 'vikram.singh@dreambot.com', password: 'password123', role_id: 3, status: 'active', last_login: '2026-03-21T09:30:00', created_at: '2023-01-05' },
    { id: 6, employee_id: 6, username: 'ananya.gupta', email: 'ananya.gupta@dreambot.com', password: 'password123', role_id: 2, status: 'active', last_login: '2026-03-20T14:00:00', created_at: '2022-06-10' },
    { id: 7, employee_id: 7, username: 'karthik.iyer', email: 'karthik.iyer@dreambot.com', password: 'password123', role_id: 3, status: 'active', last_login: '2026-03-21T08:00:00', created_at: '2023-03-01' },
    { id: 8, employee_id: 8, username: 'meera.nair', email: 'meera.nair@dreambot.com', password: 'password123', role_id: 2, status: 'active', last_login: '2026-03-19T16:30:00', created_at: '2022-08-15' },
    { id: 9, employee_id: 9, username: 'arjun.menon', email: 'arjun.menon@dreambot.com', password: 'password123', role_id: 3, status: 'active', last_login: '2026-03-21T09:15:00', created_at: '2024-01-10' },
    { id: 10, employee_id: 10, username: 'divya.krishnan', email: 'divya.krishnan@dreambot.com', password: 'password123', role_id: 3, status: 'inactive', last_login: '2026-03-15T11:00:00', created_at: '2024-06-01' }
  ],
  leave_types: [
    { id: 1, name: 'Casual Leave', days_per_year: 12, color: 'blue', carry_forward: false, can_encash: false, encash_rate: 0, requires_approval: true, min_days_advance: 2, description: 'For personal matters', gender_restriction: 'all', max_consecutive_days: 1, requires_attachment: false },
    { id: 2, name: 'Sick Leave', days_per_year: 10, color: 'green', carry_forward: true, can_encash: false, encash_rate: 0, requires_approval: true, min_days_advance: 0, requires_certificate: true, certificate_days: 3, description: 'Medical emergencies - medical certificate required', gender_restriction: 'all', max_consecutive_days: 0, requires_attachment: true },
    { id: 3, name: 'Vacation Leave', days_per_year: 21, color: 'yellow', carry_forward: true, can_encash: true, encash_rate: 2500, max_encash_days: 10, requires_approval: true, min_days_advance: 7, description: 'Annual vacation - encashable up to 10 days', gender_restriction: 'all', max_consecutive_days: 0, requires_attachment: false },
    { id: 4, name: 'Personal Leave', days_per_year: 5, color: 'purple', carry_forward: false, can_encash: false, encash_rate: 0, requires_approval: true, min_days_advance: 1, description: 'Personal work', gender_restriction: 'all', max_consecutive_days: 0, requires_attachment: false },
    { id: 5, name: 'Maternity Leave', days_per_year: 180, color: 'pink', carry_forward: false, can_encash: false, encash_rate: 0, requires_approval: true, min_days_advance: 30, description: 'Maternity benefit - paid leave for female employees', gender_restriction: 'female_only', max_consecutive_days: 0, requires_attachment: true },
    { id: 6, name: 'Paternity Leave', days_per_year: 15, color: 'teal', carry_forward: false, can_encash: false, encash_rate: 0, requires_approval: true, min_days_advance: 7, description: 'Paternity benefit - paid leave for male employees', gender_restriction: 'male_only', max_consecutive_days: 0, requires_attachment: false },
    { id: 7, name: 'Compensatory Off', days_per_year: 0, color: 'orange', carry_forward: false, can_encash: true, encash_rate: 3000, max_encash_days: 5, requires_approval: true, min_days_advance: 1, description: 'For working extra hours/weekends - encashable', gender_restriction: 'all', max_consecutive_days: 0, requires_attachment: false },
    { id: 8, name: 'Earned Leave', days_per_year: 15, color: 'indigo', carry_forward: true, can_encash: true, encash_rate: 2000, max_encash_days: 15, requires_approval: true, min_days_advance: 3, description: 'Earned based on tenure - fully encashable', gender_restriction: 'all', max_consecutive_days: 0, requires_attachment: false }
  ],
  leave_requests: [
    { id: 1, employee_id: 5, leave_type_id: 3, start_date: '2026-03-25', end_date: '2026-03-28', days: 4, status: 'pending', reason: 'Family vacation to Kerala', applied_date: '2026-03-18' },
    { id: 2, employee_id: 9, leave_type_id: 2, start_date: '2026-03-22', end_date: '2026-03-22', days: 1, status: 'pending', reason: 'Doctor appointment', applied_date: '2026-03-20' },
    { id: 3, employee_id: 7, leave_type_id: 1, start_date: '2026-03-24', end_date: '2026-03-24', days: 1, status: 'pending', reason: 'Personal work - bank visit', applied_date: '2026-03-19' },
    { id: 4, employee_id: 2, leave_type_id: 3, start_date: '2026-04-01', end_date: '2026-04-05', days: 5, status: 'approved', reason: 'Annual family trip', applied_date: '2026-03-10' },
    { id: 5, employee_id: 6, leave_type_id: 2, start_date: '2026-03-20', end_date: '2026-03-20', days: 1, status: 'approved', reason: 'Not feeling well', applied_date: '2026-03-19' }
  ],
  leave_balances: [],
  attendance: [],
  activities: [],
  notifications: [
    { id: 1, user_id: null, type: 'announcement', title: 'Welcome to Dream Bot HRMS', message: 'New HR management system is now live. Please explore all features.', is_read: false, created_at: '2026-03-20T09:00:00' },
    { id: 2, user_id: null, type: 'event', title: 'Sprint Planning Tomorrow', message: 'Don\'t forget the weekly sprint planning meeting at 10:00 AM', is_read: false, created_at: '2026-03-21T08:00:00' },
    { id: 3, user_id: null, type: 'leave', title: 'Leave Request Pending', message: 'You have 3 leave requests pending approval', is_read: false, created_at: '2026-03-21T09:30:00' },
    { id: 4, user_id: null, type: 'birthday', title: 'Upcoming Birthday', message: 'Priya Sharma\'s birthday is on March 25th', is_read: true, created_at: '2026-03-20T10:00:00' },
    { id: 5, user_id: null, type: 'system', title: 'System Update', message: 'Leave management system has been updated with new features', is_read: true, created_at: '2026-03-19T14:00:00' }
  ],
  faqs: [
    { id: 1, category: 'Leave', question: 'How do I apply for leave?', answer: 'Go to Leave Management > Click "Apply Leave" > Fill in the details > Submit. Your manager will be notified automatically.' },
    { id: 2, category: 'Leave', question: 'What is the leave encashment policy?', answer: 'Vacation Leave and Earned Leave can be encashed. Vacation Leave at ₹2,500/day (max 10 days) and Earned Leave at ₹2,000/day (max 15 days).' },
    { id: 3, category: 'Attendance', question: 'How do I check in/out?', answer: 'Go to Attendance page and click the Check In button when you arrive. Click Check Out when leaving. Your location will be recorded.' },
    { id: 4, category: 'Payroll', question: 'When is salary credited?', answer: 'Salaries are processed on the 28th of every month. If it falls on a weekend/holiday, it will be credited on the previous working day.' },
    { id: 5, category: 'Profile', question: 'How do I update my personal information?', answer: 'Click on your profile avatar in the header > Go to Profile > Edit your details > Save changes.' },
    { id: 6, category: 'Organization', question: 'How do I view the organization structure?', answer: 'Go to Organization page to see the hierarchical structure, departments, and reporting relationships.' },
    { id: 7, category: 'General', question: 'Who do I contact for HR queries?', answer: 'Email hr@dreambot.com or contact your HR representative directly through the employee directory.' },
    { id: 8, category: 'General', question: 'How do I reset my password?', answer: 'Contact your system administrator or use the "Forgot Password" link on the login page.' }
  ],
  events: [
    { id: 1, title: 'Sprint Planning', description: 'Weekly sprint planning meeting', event_type: 'meeting', event_date: '2026-03-22', event_time: '10:00', all_day: false },
    { id: 2, title: 'Priya Birthday', description: 'Birthday celebration for Priya', event_type: 'birthday', event_date: '2026-03-25', event_time: null, all_day: true },
    { id: 3, title: 'Payroll Processing', description: 'Monthly payroll', event_type: 'payroll', event_date: '2026-03-31', event_time: '14:00', all_day: false },
    { id: 4, title: 'Team Outing', description: 'Quarterly team outing', event_type: 'event', event_date: '2026-04-05', event_time: '10:00', all_day: false },
    { id: 5, title: 'Good Friday', description: 'Office closed', event_type: 'holiday', event_date: '2026-04-03', event_time: null, all_day: true },
    { id: 6, title: 'Q1 Review', description: 'Q1 performance review', event_type: 'meeting', event_date: '2026-04-01', event_time: '09:00', all_day: false },
    { id: 7, title: 'AWS Training', description: 'Cloud training session', event_type: 'training', event_date: '2026-03-28', event_time: '14:00', all_day: false }
  ],
  payroll: [],
  payroll_settings: {
    pay_day: 28,
    pay_frequency: 'monthly',
    currency: 'INR',
    tax_deduction: 20,
    pf_percentage: 12,
    esi_percentage: 1.75,
    professional_tax: 200,
    overtime_rate: 1.5
  },
  notification_settings: {
    email_notifications: true,
    leave_request_notification: true,
    leave_approval_notification: true,
    birthday_notification: true,
    payroll_notification: true,
    attendance_reminder: true,
    system_updates: false
  },
  system_settings: {
    company_name: 'Dream Bot',
    company_address: 'Tech Park, Bangalore, India',
    company_email: 'hr@dreambot.com',
    company_phone: '+91 80 1234 5678',
    timezone: 'Asia/Kolkata',
    date_format: 'DD-MM-YYYY',
    min_password_length: 8,
    password_max_age: 90,
    require_uppercase: true,
    require_lowercase: true,
    require_numbers: true,
    require_special_chars: true,
    session_timeout: 480,
    two_factor_auth: false,
    single_sign_on: false,
    ip_restriction: false,
    allowed_ips: []
  },
  working_hours: [
    { id: 1, day_of_week: 'Monday', is_enabled: true, start_time: '09:00', end_time: '18:00' },
    { id: 2, day_of_week: 'Tuesday', is_enabled: true, start_time: '09:00', end_time: '18:00' },
    { id: 3, day_of_week: 'Wednesday', is_enabled: true, start_time: '09:00', end_time: '18:00' },
    { id: 4, day_of_week: 'Thursday', is_enabled: true, start_time: '09:00', end_time: '18:00' },
    { id: 5, day_of_week: 'Friday', is_enabled: true, start_time: '09:00', end_time: '18:00' },
    { id: 6, day_of_week: 'Saturday', is_enabled: false, start_time: '10:00', end_time: '14:00' },
    { id: 7, day_of_week: 'Sunday', is_enabled: false, start_time: '00:00', end_time: '00:00' }
  ]
};

// ===================================================================
// DYNAMIC SEED DATA COMPUTATIONS (same as original)
// ===================================================================

// Initialize leave balances for all employees
const currentYear = new Date().getFullYear();
initialData.employees.forEach(emp => {
  initialData.leave_types.forEach(lt => {
    initialData.leave_balances.push({
      id: initialData.leave_balances.length + 1,
      employee_id: emp.id,
      leave_type_id: lt.id,
      balance: lt.days_per_year,
      year: currentYear
    });
  });
});

// Initialize today's attendance
const today = new Date().toISOString().split('T')[0];
const attendanceData = [
  { employee_id: 1, check_in: '08:45', check_out: null, status: 'present', location: 'Office' },
  { employee_id: 2, check_in: '09:00', check_out: null, status: 'present', location: 'Office' },
  { employee_id: 3, check_in: '08:30', check_out: null, status: 'present', location: 'Office' },
  { employee_id: 4, check_in: '08:50', check_out: null, status: 'present', location: 'Office' },
  { employee_id: 5, check_in: '09:15', check_out: null, status: 'present', location: 'Office' },
  { employee_id: 6, check_in: null, check_out: null, status: 'leave', location: null },
  { employee_id: 7, check_in: '09:05', check_out: null, status: 'present', location: 'Office' },
  { employee_id: 8, check_in: '08:55', check_out: null, status: 'present', location: 'Remote' },
  { employee_id: 9, check_in: '09:10', check_out: null, status: 'present', location: 'Remote' },
  { employee_id: 10, check_in: null, check_out: null, status: 'absent', location: null }
];
attendanceData.forEach((att, idx) => {
  initialData.attendance.push({ id: idx + 1, ...att, date: today });
});

// Initialize activities
const now = new Date();
const activitiesData = [
  { employee_id: 5, activity_type: 'leave_request', description: 'Vikram Singh applied for vacation leave', status: 'pending', created_at: new Date(now - 10 * 60000).toISOString() },
  { employee_id: 1, activity_type: 'check_in', description: 'Rajesh Kumar checked in at Office', status: 'success', created_at: new Date(now - 25 * 60000).toISOString() },
  { employee_id: null, activity_type: 'payroll', description: 'February payroll processing completed', status: 'success', created_at: new Date(now - 2 * 3600000).toISOString() },
  { employee_id: 9, activity_type: 'leave_request', description: 'Arjun Menon applied for sick leave', status: 'pending', created_at: new Date(now - 3 * 3600000).toISOString() },
  { employee_id: 7, activity_type: 'leave_request', description: 'Karthik Iyer applied for casual leave', status: 'pending', created_at: new Date(now - 5 * 3600000).toISOString() },
  { employee_id: 4, activity_type: 'onboarding', description: 'Sneha Reddy completed new hire documentation', status: 'success', created_at: new Date(now - 24 * 3600000).toISOString() },
  { employee_id: 8, activity_type: 'report', description: 'Meera Nair generated marketing report', status: 'success', created_at: new Date(now - 26 * 3600000).toISOString() },
  { employee_id: 1, activity_type: 'system', description: 'Rajesh Kumar updated system settings', status: 'success', created_at: new Date(now - 48 * 3600000).toISOString() }
];
activitiesData.forEach((act, idx) => {
  initialData.activities.push({ id: idx + 1, ...act });
});

// Initialize payroll using employee salaries
let payrollId = 1;
initialData.employees.forEach(emp => {
  const salary = emp.salary || 50000;
  const allowances = salary * 0.2;
  const pf = salary * 0.12;
  const tax = salary * 0.1;
  const deductions = pf + tax;
  const netSalary = salary + allowances - deductions;

  // February payroll (completed)
  initialData.payroll.push({
    id: payrollId++, employee_id: emp.id, month: 2, year: 2026,
    basic_salary: salary, allowances, deductions, net_salary: netSalary,
    status: 'completed', processed_date: '2026-02-28'
  });
  // March payroll (pending)
  initialData.payroll.push({
    id: payrollId++, employee_id: emp.id, month: 3, year: 2026,
    basic_salary: salary, allowances, deductions, net_salary: netSalary,
    status: 'pending', processed_date: null
  });
});

// ===================================================================
// COLLECTION NAMES (maps to MongoDB collections)
// ===================================================================
const COLLECTIONS = [
  'positions', 'departments', 'employees', 'roles', 'users',
  'leave_types', 'leave_requests', 'leave_balances',
  'attendance', 'activities', 'notifications', 'faqs',
  'events', 'payroll', 'working_hours'
];

const SETTINGS_KEYS = ['payroll_settings', 'notification_settings', 'system_settings', 'security_settings'];

// ===================================================================
// DATA STORE CLASS — MongoDB-backed, same interface as before
// ===================================================================
class DataStore {
  constructor() {
    this.client = null;
    this.db = null;
    this.data = {};
    this._initialized = false;
    this._savePromise = Promise.resolve(); // Serialization queue for saves
  }

  // ------ Connect to MongoDB and load data ------
  async init() {
    if (this._initialized) return this;

    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/hrms';

    this.client = new MongoClient(uri);
    await this.client.connect();
    this.db = this.client.db(); // uses DB name from the URI

    console.log(`MongoDB connected: ${this.db.databaseName}`);

    // Create unique indexes on 'id' field for every collection to prevent duplicates
    for (const name of COLLECTIONS) {
      await this.db.collection(name).createIndex({ id: 1 }, { unique: true }).catch(() => {});
    }

    // Load data from MongoDB (or seed if empty)
    await this._load();
    this._initialized = true;

    // Ensure DB is closed cleanly on process exit
    process.on('SIGINT', async () => {
      await this.client.close();
      process.exit(0);
    });
    process.on('SIGTERM', async () => {
      await this.client.close();
      process.exit(0);
    });

    return this;
  }

  // ------ Check if DB has data ------
  async _isEmpty() {
    const count = await this.db.collection('positions').countDocuments();
    return count === 0;
  }

  // ------ Load all data from MongoDB into memory ------
  async _load() {
    const empty = await this._isEmpty();
    if (empty) {
      console.log('Seeding MongoDB with initial data...');
      await this._seedFromData(initialData);
    }
    await this._loadAll();
  }

  // ------ Load all collections into the JS data object ------
  async _loadAll() {
    for (const name of COLLECTIONS) {
      const docs = await this.db.collection(name).find({}).toArray();
      // Strip MongoDB _id from the objects so they match the original shape
      this.data[name] = docs.map(doc => {
        const { _id, ...rest } = doc;
        return rest;
      });
    }
    for (const key of SETTINGS_KEYS) {
      this.data[key] = await this._loadSetting(key);
    }
  }

  // ------ Load a settings value ------
  async _loadSetting(key) {
    const doc = await this.db.collection('settings').findOne({ _key: key });
    if (doc) return doc.value;
    return initialData[key] || {};
  }

  // ------ Save all in-memory data to MongoDB ------
  // Serialized: queues saves so only one runs at a time, preventing race conditions
  save() {
    this._savePromise = this._savePromise
      .then(() => this._saveAsync())
      .catch(err => console.error('MongoDB save error:', err));
  }

  async _saveAsync() {
    for (const name of COLLECTIONS) {
      const col = this.db.collection(name);
      const rows = this.data[name] || [];

      if (rows.length > 0) {
        // Delete documents whose id is NOT in the current in-memory data
        const currentIds = rows.map(r => r.id);
        await col.deleteMany({ id: { $nin: currentIds } });

        // Upsert each document by its id — prevents duplicates
        const bulkOps = rows.map(r => {
          const { _id, ...doc } = r;
          return {
            replaceOne: {
              filter: { id: doc.id },
              replacement: doc,
              upsert: true
            }
          };
        });
        await col.bulkWrite(bulkOps);
      } else {
        await col.deleteMany({});
      }
    }
    for (const key of SETTINGS_KEYS) {
      if (this.data[key] !== undefined) {
        await this.db.collection('settings').updateOne(
          { _key: key },
          { $set: { _key: key, value: this.data[key] } },
          { upsert: true }
        );
      }
    }
  }

  // ------ Seed the database from a data object ------
  async _seedFromData(data) {
    for (const name of COLLECTIONS) {
      const rows = data[name];
      if (rows && rows.length > 0) {
        const docs = rows.map(r => ({ ...r }));
        await this.db.collection(name).insertMany(docs);
      }
    }
    for (const key of SETTINGS_KEYS) {
      if (data[key]) {
        await this.db.collection('settings').updateOne(
          { _key: key },
          { $set: { _key: key, value: data[key] } },
          { upsert: true }
        );
      }
    }
  }

  // ------ Reset to initial seed data ------
  async reset() {
    // Wait for any pending saves to finish before resetting
    await this._savePromise;

    for (const name of COLLECTIONS) {
      await this.db.collection(name).deleteMany({});
    }
    await this.db.collection('settings').deleteMany({});
    await this._seedFromData(initialData);
    await this._loadAll();
  }
}

// Export a singleton instance. Callers must await init() before use.
const store = new DataStore();
module.exports = store;
