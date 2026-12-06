import { useAuth } from '../../context/AuthContext';
import { Page } from '../../components/layout/AppShell';
import { LockedDetails, LogoutButton, PreferencesCard, ProfileHeader } from '../../components/profile/ProfileParts';
import { Icon } from '../../components/ui';

// Web port of ProfileSettingsScreen (client): read-only organization details
// provisioned by the Company Admin, own photo change, theme and sign out.
const ClientProfilePage = () => {
  const { currentUser } = useAuth();
  const orgName = currentUser?.companyName || '';

  return (
    <Page eyebrow="Client Portal" title="Client Profile & Settings" back="/client">
      <div className="note-box mb-12">
        <Icon name="lock-closed" size={14} /> Read-Only Client Profile: contact your Company Administrator to update organization details.
      </div>
      <div className="profile-layout">
        <div>
          <ProfileHeader user={currentUser} role="CLIENT" subtitle={orgName || currentUser?.email} canChangePhoto />
        </div>
        <div>
          <LockedDetails
            title="Client & Organization Details"
            rows={[
              { label: 'Organization Name', value: orgName },
              { label: 'Client Representative', value: currentUser?.name },
              { label: 'Work Email', value: currentUser?.email },
              { label: 'Phone Contact', value: currentUser?.phone },
            ]}
          />
          <PreferencesCard title="Appearance & Theme" />
          <LogoutButton label="Sign Out of Account" portalName={orgName || 'the partner portal'} />
        </div>
      </div>
    </Page>
  );
};

export default ClientProfilePage;
