import { Route, Routes } from 'react-router-dom';
import { HomeRedirect, RequireRole } from './guards';
import LoginPage from '../pages/auth/LoginPage';
import NotFoundPage from '../pages/NotFoundPage';
import Placeholder from './Placeholder';
import SuperAdminDashboardPage from '../pages/superAdmin/SuperAdminDashboardPage';
import CompanyAdminsPage from '../pages/superAdmin/CompanyAdminsPage';
import SuperAdminProfilePage from '../pages/superAdmin/SuperAdminProfilePage';
import AdminDashboardPage from '../pages/admin/AdminDashboardPage';
import CompanyProfilePage from '../pages/admin/CompanyProfilePage';
import EmployeeDirectoryPage from '../pages/admin/EmployeeDirectoryPage';
import EmployeeFormPage from '../pages/admin/EmployeeFormPage';
import AdminProfilePage from '../pages/admin/AdminProfilePage';

const P = (title, mirrors, step) => <Placeholder title={title} mirrors={mirrors} step={step} />;

// Route table — one block per role portal, matching the mobile navigators
// (tabs + stack screens). Later steps replace the placeholders.
const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<HomeRedirect />} />
    <Route path="/login" element={<LoginPage />} />

    {/* SUPER_ADMIN — SuperAdminNavigator */}
    <Route path="/super-admin" element={<RequireRole role="SUPER_ADMIN" />}>
      <Route index element={<SuperAdminDashboardPage />} />
      <Route path="admins" element={<CompanyAdminsPage />} />
      <Route path="profile" element={<SuperAdminProfilePage />} />
    </Route>

    {/* ADMIN — AdminDrawerNavigator */}
    <Route path="/admin" element={<RequireRole role="ADMIN" />}>
      <Route index element={<AdminDashboardPage />} />
      <Route path="company" element={<CompanyProfilePage />} />
      <Route path="employees" element={<EmployeeDirectoryPage />} />
      <Route path="employees/new" element={<EmployeeFormPage />} />
      <Route path="employees/:email" element={<EmployeeFormPage key="edit" />} />
      <Route path="profile" element={<AdminProfilePage />} />
    </Route>

    {/* HR — HRNavigator */}
    <Route path="/hr" element={<RequireRole role="HR" />}>
      <Route index element={P('HR Dashboard', 'HRDashboardScreen', 6)} />
      <Route path="attendance" element={P('Company Attendance', 'CompanyAttendanceScreen', 6)} />
      <Route path="payroll" element={P('Salary Estimates', 'SalaryEstimatesScreen', 6)} />
      <Route path="payroll/config" element={P('Salary Configuration', 'SalaryConfigScreen', 6)} />
      <Route path="tickets" element={P('HR Ticket Queue', 'HRTicketListScreen', 6)} />
      <Route path="tickets/:ticketId" element={P('Ticket Detail', 'HRTicketDetailScreen', 6)} />
      <Route path="profile" element={P('HR Profile', 'HRProfileScreen', 6)} />
    </Route>

    {/* MANAGER — ManagerNavigator */}
    <Route path="/manager" element={<RequireRole role="MANAGER" />}>
      <Route index element={P('Manager Dashboard', 'ManagerDashboardScreen', 7)} />
      <Route path="team" element={P('Team Attendance', 'TeamAttendanceScreen', 7)} />
      <Route path="leaves" element={P('Team Leave Requests', 'TeamLeaveRequestsScreen', 7)} />
      <Route path="tasks" element={P('Team Task Board', 'TaskManagementScreen', 8)} />
      <Route path="tasks/:taskId" element={P('Task Detail', 'TaskDetailScreen', 8)} />
      <Route path="requirements" element={P('Client Requirements', 'RequirementCoordinationScreen', 8)} />
      <Route path="profile" element={P('Manager Profile', 'ManagerProfileScreen', 7)} />
    </Route>

    {/* EMPLOYEE — EmployeeNavigator */}
    <Route path="/employee" element={<RequireRole role="EMPLOYEE" />}>
      <Route index element={P('My Workspace', 'EmployeeDashboardScreen', 9)} />
      <Route path="attendance" element={P('Attendance', 'AttendanceActionScreen', 9)} />
      <Route path="salary" element={P('My Salary Estimate', 'MySalaryEstimateScreen', 9)} />
      <Route path="requests" element={P('Work & Requests', 'WorkAndRequestsHubScreen', 9)} />
      <Route path="tickets/:ticketId" element={P('Ticket Detail', 'MyHRTicketDetailScreen', 9)} />
      <Route path="profile" element={P('My Profile', 'EmployeeProfileScreen', 9)} />
    </Route>

    {/* CLIENT — ClientNavigator */}
    <Route path="/client" element={<RequireRole role="CLIENT" />}>
      <Route index element={P('Client Dashboard', 'ClientDashboardScreen', 10)} />
      <Route path="milestones" element={P('My Requirements', 'MyRequirementsScreen', 10)} />
      <Route path="profile" element={P('Client Profile', 'ProfileSettingsScreen', 10)} />
    </Route>

    <Route path="*" element={<NotFoundPage />} />
  </Routes>
);

export default AppRoutes;
