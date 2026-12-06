import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getItem, setItem } from '../../services/storage';
import { Page } from '../../components/layout/AppShell';
import { LockedDetails, LogoutButton, PreferencesCard, ProfileHeader } from '../../components/profile/ProfileParts';
import { Switch } from '../../components/ui';

// Web port of ManagerProfileScreen: admin-managed (locked) details, app
// preferences and sign out.
const SOUND_KEY = '@wms_manager_task_sound';

const ManagerProfilePage = () => {
  const { currentUser } = useAuth();
  const [soundOnTasks, setSoundOnTasks] = useState(() => getItem(SOUND_KEY, true));

  return (
    <Page eyebrow="Engineering Management" title="Manager View Profile & Workspace" back="/manager">
      <div className="profile-layout">
        <div>
          <ProfileHeader user={currentUser} role="MANAGER" roleText="Engineering Manager" subtitle={currentUser?.email} canChangePhoto />
        </div>
        <div>
          <LockedDetails
            title="Personal & Contact Details (Managed by Admin)"
            rows={[
              { label: 'Full Name', value: currentUser?.name },
              { label: 'Work Email', value: currentUser?.email },
              { label: 'Mobile', value: currentUser?.phone },
              { label: 'Work Hours & Timezone', value: currentUser?.workHours },
              { label: 'Slack Handle', value: currentUser?.slackHandle },
            ]}
            note="Contact your Company Administrator to modify contract or assignment details."
          />
          <PreferencesCard title="App Preferences">
            <Switch
              checked={soundOnTasks}
              onChange={(v) => setSoundOnTasks(setItem(SOUND_KEY, v))}
              label="Sound on Task Submissions"
              description="Chime on milestone completion"
            />
          </PreferencesCard>
          <LogoutButton label="Sign Out of Manager Account" portalName="the Engineering Manager session" />
        </div>
      </div>
    </Page>
  );
};

export default ManagerProfilePage;
