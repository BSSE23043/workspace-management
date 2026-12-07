import { useAuth } from '../../context/AuthContext';
import { Page } from '../../components/layout/AppShell';
import { LockedDetails, LogoutButton, PreferencesCard, ProfileHeader } from '../../components/profile/ProfileParts';
import { Alert, Icon, SectionTitle, Switch } from '../../components/ui';
import { getItem, setItem } from '../../services/storage';
import { useState } from 'react';

// Web port of HRProfileScreen: privileges grid, admin-managed (locked)
// personnel details, preferences and logout.
const SCOPES = [
  { icon: 'shield-checkmark', title: 'Attendance Override', sub: 'Audit punch logs' },
  { icon: 'cash', title: 'Custom Deduction', sub: 'Configure rates' },
  { icon: 'ticket', title: 'Ticket Resolution', sub: 'Dispute timeline' },
  { icon: 'wallet', title: 'Monthly Payroll', sub: 'Lock & export slip' },
];
const NOTIFY_KEY = '@wms_hr_ticket_alerts';

const HRProfilePage = () => {
  const { currentUser } = useAuth();
  const [notifyOnTickets, setNotifyOnTickets] = useState(() => getItem(NOTIFY_KEY, true));
  const [photoFeedback, setPhotoFeedback] = useState(null);

  return (
    <Page eyebrow="Human Resources" title="HR View Profile & Credentials" back="/hr">
      <div className="profile-layout">
        <div>
          {photoFeedback && <Alert tone={photoFeedback.tone} title={photoFeedback.title}>{photoFeedback.message}</Alert>}
          <ProfileHeader
            user={currentUser}
            role="HR"
            roleText="HR & Payroll Specialist"
            subtitle={currentUser?.email}
            canChangePhoto
            onFeedback={setPhotoFeedback}
          />
        </div>
        <div>
          <SectionTitle>Operational Scope &amp; Privileges</SectionTitle>
          <div className="scope-grid hr-scope-grid">
            {SCOPES.map((s) => (
              <div key={s.title} className="scope-card">
                <Icon name={s.icon} size={18} />
                <strong>{s.title}</strong>
                <span>{s.sub}</span>
              </div>
            ))}
          </div>
          <LockedDetails
            title="Personnel Details (Managed by Admin)"
            rows={[
              { label: 'Full Name', value: currentUser?.name },
              { label: 'Work Email', value: currentUser?.email },
              { label: 'Direct Extension / Mobile', value: currentUser?.phone },
              { label: 'Office Station', value: currentUser?.location },
              { label: 'Emergency Contact', value: currentUser?.emergencyContact },
            ]}
            note="To modify contact or assignment details, please coordinate with your Company Administrator."
          />
          <PreferencesCard title="Preferences & Compliance">
            <Switch
              checked={notifyOnTickets}
              onChange={(v) => setNotifyOnTickets(setItem(NOTIFY_KEY, v))}
              label="Ticket Activity Alerts"
              description="Notify me about new support requests"
            />
          </PreferencesCard>
          <LogoutButton label="Log Out of Operations" portalName="the HR Operations session" />
        </div>
      </div>
    </Page>
  );
};

export default HRProfilePage;
