import { useAuth } from '../../context/AuthContext';
import { Page } from '../../components/layout/AppShell';
import { LockedDetails, LogoutButton, PreferencesCard, ProfileHeader } from '../../components/profile/ProfileParts';

// Web port of SuperAdminProfileScreen: read-only hardcoded account details,
// dark-mode preference and logout.
const SuperAdminProfilePage = () => {
  const { currentUser } = useAuth();
  return (
    <Page eyebrow="Super Admin Portal" title="Platform Owner Profile" back="/super-admin">
      <div className="profile-layout">
        <div>
          <ProfileHeader user={currentUser} role="SUPER_ADMIN" subtitle={currentUser?.email} canChangePhoto />
        </div>
        <div>
          <LockedDetails
            title="Platform Account Details"
            rows={[
              { label: 'Full Name', value: currentUser?.name },
              { label: 'Email', value: currentUser?.email },
              { label: 'Role', value: 'Super Admin (Platform Owner)' },
              { label: 'Location', value: currentUser?.location },
            ]}
            note="Super Admin credentials are hardcoded in the app and cannot be edited from this screen."
          />
          <PreferencesCard />
          <LogoutButton label="Log Out of Platform" portalName="the Super Admin portal" />
        </div>
      </div>
    </Page>
  );
};

export default SuperAdminProfilePage;
