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
import HRDashboardPage from '../pages/hr/HRDashboardPage';
import CompanyAttendancePage from '../pages/hr/CompanyAttendancePage';
import SalaryEstimatesPage from '../pages/hr/SalaryEstimatesPage';
import SalaryConfigPage from '../pages/hr/SalaryConfigPage';
import HRTicketListPage from '../pages/hr/HRTicketListPage';
import HRTicketDetailPage from '../pages/hr/HRTicketDetailPage';
import HRProfilePage from '../pages/hr/HRProfilePage';
import ManagerDashboardPage from '../pages/manager/ManagerDashboardPage';
import TeamAttendancePage from '../pages/manager/TeamAttendancePage';
import TeamLeaveRequestsPage from '../pages/manager/TeamLeaveRequestsPage';
import ManagerProfilePage from '../pages/manager/ManagerProfilePage';
import TaskManagementPage from '../pages/manager/TaskManagementPage';
import TaskDetailPage from '../pages/manager/TaskDetailPage';
import RequirementCoordinationPage from '../pages/manager/RequirementCoordinationPage';
import EmployeeDashboardPage from '../pages/employee/EmployeeDashboardPage';
import AttendancePage from '../pages/employee/AttendancePage';
import MySalaryPage from '../pages/employee/MySalaryPage';
import WorkAndRequestsPage from '../pages/employee/WorkAndRequestsPage';
import MyTicketDetailPage from '../pages/employee/MyTicketDetailPage';
import EmployeeProfilePage from '../pages/employee/EmployeeProfilePage';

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
      <Route index element={<HRDashboardPage />} />
      <Route path="attendance" element={<CompanyAttendancePage />} />
      <Route path="payroll" element={<SalaryEstimatesPage />} />
      <Route path="payroll/config" element={<SalaryConfigPage />} />
      <Route path="tickets" element={<HRTicketListPage />} />
      <Route path="tickets/:ticketId" element={<HRTicketDetailPage />} />
      <Route path="profile" element={<HRProfilePage />} />
    </Route>

    {/* MANAGER — ManagerNavigator */}
    <Route path="/manager" element={<RequireRole role="MANAGER" />}>
      <Route index element={<ManagerDashboardPage />} />
      <Route path="team" element={<TeamAttendancePage />} />
      <Route path="leaves" element={<TeamLeaveRequestsPage />} />
      <Route path="tasks" element={<TaskManagementPage />} />
      <Route path="tasks/:taskId" element={<TaskDetailPage />} />
      <Route path="requirements" element={<RequirementCoordinationPage />} />
      <Route path="profile" element={<ManagerProfilePage />} />
    </Route>

    {/* EMPLOYEE — EmployeeNavigator */}
    <Route path="/employee" element={<RequireRole role="EMPLOYEE" />}>
      <Route index element={<EmployeeDashboardPage />} />
      <Route path="attendance" element={<AttendancePage />} />
      <Route path="salary" element={<MySalaryPage />} />
      <Route path="requests" element={<WorkAndRequestsPage />} />
      <Route path="tickets/:ticketId" element={<MyTicketDetailPage />} />
      <Route path="profile" element={<EmployeeProfilePage />} />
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
