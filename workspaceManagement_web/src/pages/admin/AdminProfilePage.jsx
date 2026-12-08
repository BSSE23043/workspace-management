import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Page } from '../../components/layout/AppShell';
import { LogoutButton, PreferencesCard, ProfileHeader } from '../../components/profile/ProfileParts';
import { Button, Card, InlineFeedback, Input, useInlineFeedback } from '../../components/ui';

// Web port of AdminProfileScreen: the Company Admin can edit every personal
// field (unlike other roles, whose details are locked).
const AdminProfilePage = () => {
  const { currentUser, updateCurrentUser } = useAuth();
  const { feedback, showFeedback } = useInlineFeedback();
  const [name, setName] = useState(currentUser?.name || '');
  const [title, setTitle] = useState(currentUser?.title || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [location, setLocation] = useState(currentUser?.location || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      showFeedback('danger', 'Error', 'Full Name cannot be empty.');
      return;
    }
    setSaving(true);
    const res = await updateCurrentUser({ name: name.trim(), title: title.trim(), phone: phone.trim(), location: location.trim() });
    setSaving(false);
    if (res.success) showFeedback('success', 'Profile Saved', 'Administrator profile details updated.');
    else showFeedback('danger', 'Error', res.error || 'Failed to update profile.');
  };

  return (
    <Page eyebrow="Company Admin Portal" title="Admin Profile & Account Settings" back="/admin">
      <InlineFeedback feedback={feedback} />
      <div className="profile-layout">
        <div>
          <ProfileHeader
            user={currentUser}
            role="ADMIN"
            roleText="Company Administrator (Full Access)"
            subtitle={currentUser?.email}
            canChangePhoto
          />
        </div>
        <div>
          <Card
            title="Editable Profile Fields (Admin Only)"
            subtitle="As Company Administrator, you hold full permission to edit personal details"
          >
            <form onSubmit={handleSave}>
              <Input label="Full Name" value={name} onChange={(e) => setName(e.target.value)} />
              <Input label="Job Title & Role Designation" value={title} onChange={(e) => setTitle(e.target.value)} />
              <Input label="Direct Mobile / Phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
              <Input label="Assigned Location / Floor" value={location} onChange={(e) => setLocation(e.target.value)} />
              <Button type="submit" size="lg" fullWidth loading={saving}>
                Save Profile Changes
              </Button>
            </form>
          </Card>
          <PreferencesCard title="Security & System Preferences" />
          <LogoutButton label="Sign Out of Admin Session" portalName="Admin session" />
        </div>
      </div>
    </Page>
  );
};

export default AdminProfilePage;
