import { useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import { ROLE_THEMES } from '../../theme/roles';
import { Alert, Avatar, Badge, Button, Card, ConfirmDialog, Icon, Switch } from '../ui';

// Building blocks shared by every role's profile page (the mobile app repeats
// the same avatar card / locked rows / preferences / logout on each one).

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

// Reads an image file into a data: URI — the web stand-in for the mobile
// react-native-image-picker gallery flow (utils/imagePicker.js).
export const readImageFile = (file) =>
  new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please choose an image file.'));
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      reject(new Error('Please choose an image smaller than 2 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read that image.'));
    reader.readAsDataURL(file);
  });

export const ProfileHeader = ({
  user,
  role,
  roleText,
  subtitle,
  canChangePhoto = false,
  changePhotoLabel = 'Change Profile Photo',
  onFeedback,
}) => {
  const { setOwnAvatar } = useAuth();
  const fileRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const [photoFeedback, setPhotoFeedback] = useState(null);
  const theme = ROLE_THEMES[role || user?.role] || ROLE_THEMES.EMPLOYEE;

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUri = await readImageFile(file);
      setSaving(true);
      setOwnAvatar(dataUri);
      const feedback = {
        tone: 'success',
        title: 'Display Picture Updated',
        message: 'Your new profile photo is saved on this browser.',
      };
      if (onFeedback) onFeedback(feedback);
      else setPhotoFeedback(feedback);
    } catch (err) {
      const feedback = { tone: 'danger', title: 'Photo Not Saved', message: err.message };
      if (onFeedback) onFeedback(feedback);
      else setPhotoFeedback(feedback);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="profile-hero">
      <div className="profile-avatar">
        <Avatar name={user?.name} src={user?.avatarCustomUri} size={88} />
      </div>
      <h2 className="profile-name">{user?.name}</h2>
      {subtitle && <p className="text-secondary">{subtitle}</p>}
      <Badge tone="primary" className="profile-role">{roleText || theme.roleLabel}</Badge>
      {!onFeedback && photoFeedback && (
        <Alert tone={photoFeedback.tone} title={photoFeedback.title}>
          {photoFeedback.message}
        </Alert>
      )}
      {canChangePhoto && (
        <>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={handleFile} />
          <Button size="sm" variant="outline" icon="camera" loading={saving} onClick={() => fileRef.current?.click()}>
            {changePhotoLabel}
          </Button>
        </>
      )}
    </Card>
  );
};

// Read-only "🔒" rows (HR / Manager / Employee / Client / Super Admin details).
export const LockedDetails = ({ title, rows, note }) => (
  <Card title={title}>
    <dl className="locked-list">
      {rows.map((r) => (
        <div key={r.label} className="locked-row">
          <dt>{r.label}</dt>
          <dd>{r.value || '—'}</dd>
          <Icon name="lock-closed" size={12} className="text-muted" />
        </div>
      ))}
    </dl>
    {note && (
      <p className="locked-note">
        <Icon name="lock-closed" size={11} /> {note}
      </p>
    )}
  </Card>
);

export const PreferencesCard = ({ title = 'Preferences', children }) => {
  const { isDark, toggleTheme } = useTheme();
  return (
    <Card title={title}>
      <Switch label="Dark Mode" description="Applies to the whole portal" checked={isDark} onChange={toggleTheme} />
      {children}
    </Card>
  );
};

export const LogoutButton = ({ label = 'Log Out', portalName = 'the portal' }) => {
  const { logout } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="dangerSoft" icon="log-out" fullWidth onClick={() => setOpen(true)}>
        {label}
      </Button>
      <ConfirmDialog
        open={open}
        title="Log Out"
        message={`Are you sure you want to log out of ${portalName}?`}
        confirmLabel="Log Out"
        tone="danger"
        onCancel={() => setOpen(false)}
        onConfirm={logout}
      />
    </>
  );
};
