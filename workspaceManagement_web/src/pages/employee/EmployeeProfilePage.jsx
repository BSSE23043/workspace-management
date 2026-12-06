import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import useCompanyUsers from '../../hooks/useCompanyUsers';
import { getItem, setItem } from '../../services/storage';
import { Page } from '../../components/layout/AppShell';
import { LockedDetails, LogoutButton, PreferencesCard, ProfileHeader } from '../../components/profile/ProfileParts';
import { Switch } from '../../components/ui';

// Web port of EmployeeProfileScreen: avatar (employees may change their own
// photo), admin-managed personal & assignment details (read-only),
// preferences and logout.
const ALERTS_KEY = '@wms_employee_task_alerts';

const EmployeeProfilePage = () => {
  const { currentUser } = useAuth();
  const { users } = useCompanyUsers();
  const [taskAlerts, setTaskAlerts] = useState(() => getItem(ALERTS_KEY, true));

  const managerKey = String(currentUser?.managerId || currentUser?.reportsTo || '').toLowerCase();
  const manager = users.find((u) => String(u.email || u.id).toLowerCase() === managerKey);
  const managerLabel = manager ? `${manager.name} (${manager.email})` : currentUser?.reportsTo || currentUser?.managerId;

  return (
    <Page eyebrow="Employee Self-Service" title="My Profile & Workplace" back="/employee">
      <div className="profile-layout">
        <div>
          <ProfileHeader user={currentUser} role="EMPLOYEE" subtitle={currentUser?.title || currentUser?.email} canChangePhoto />
        </div>
        <div>
          <LockedDetails
            title="Personal Information (Managed by Admin)"
            rows={[
              { label: 'Full Legal Name', value: currentUser?.name },
              { label: 'Work Email', value: currentUser?.email },
              { label: 'Phone', value: currentUser?.phone },
            ]}
            note="All legal identifiers are centrally provisioned by your Company Administrator."
          />
          <LockedDetails
            title="Employment & Assignment"
            rows={[
              { label: 'Job Title', value: currentUser?.title },
              { label: 'Company', value: currentUser?.companyName || currentUser?.companyId },
              { label: 'Assigned Reporting Manager', value: managerLabel },
            ]}
          />
          <PreferencesCard title="Workspace Preferences & Settings">
            <Switch
              checked={taskAlerts}
              onChange={(v) => setTaskAlerts(setItem(ALERTS_KEY, v))}
              label="Task Push Alerts"
              description="Notify me when my manager updates a task"
            />
          </PreferencesCard>
          <LogoutButton label="Log Out" portalName="the employee workspace" />
        </div>
      </div>
    </Page>
  );
};

export default EmployeeProfilePage;
