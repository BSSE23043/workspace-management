import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { createCompanyUser, fetchCompanyUsers, updateCompanyUser } from '../../services/adminApi';
import { isValidEmail } from '../../utils/validation';
import { Page } from '../../components/layout/AppShell';
import { readImageFile } from '../../components/profile/ProfileParts';
import { Alert, Avatar, Button, Card, Chip, ChipGroup, EmptyState, InlineFeedback, Input, Loader, Switch, useInlineFeedback } from '../../components/ui';
import { SYSTEM_ROLES } from './companyConstants';

// Web port of EmployeeFormScreen: provision a new company user or edit an
// existing one (credentials, role, reporting manager, active flag, DP).
const DEFAULT_PASSWORD = 'password123';

const EmployeeFormPage = () => {
  const { email: routeEmail } = useParams();
  const navigate = useNavigate();
  const { feedback, showFeedback } = useInlineFeedback();
  const { currentUser, avatarFor, setAvatarFor } = useAuth();
  const companyId = currentUser?.companyId;
  const fileRef = useRef(null);

  const [users, setUsers] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState(DEFAULT_PASSWORD);
  const [role, setRole] = useState('EMPLOYEE');
  const [selectedManagerEmail, setSelectedManagerEmail] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [dp, setDp] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const existingUser = useMemo(
    () => (routeEmail ? users.find((u) => u.email === routeEmail.toLowerCase() || u.id === routeEmail) : null),
    [users, routeEmail]
  );
  const isEditing = Boolean(existingUser);
  const managerOptions = users.filter((u) => u.role === 'MANAGER' && u.email !== existingUser?.email);

  useEffect(() => {
    (async () => {
      try {
        const list = companyId ? await fetchCompanyUsers(companyId) : [];
        setUsers(list);
        const existing = routeEmail ? list.find((u) => u.email === routeEmail.toLowerCase() || u.id === routeEmail) : null;
        if (existing) {
          setName(existing.name || '');
          setEmail(existing.email || '');
          setPassword('');
          setRole(existing.role || 'EMPLOYEE');
          const mgr = list.find((u) => u.role === 'MANAGER' && u.email === (existing.managerEmail || existing.managerId));
          setSelectedManagerEmail(mgr ? mgr.email : '');
          setIsActive(existing.isActive !== false);
          setDp(avatarFor(existing.email));
        } else {
          setSelectedManagerEmail(list.find((u) => u.role === 'MANAGER')?.email || '');
        }
      } catch (err) {
        setLoadError(err.message);
      } finally {
        setIsLoaded(true);
      }
    })();
    // avatarFor only seeds the initial DP preview.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId, routeEmail]);

  const handlePickDp = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setDp(await readImageFile(file));
    } catch (err) {
      showFeedback('danger', 'Photo Not Used', err.message);
    }
  };

  const hasMissingManager = role === 'EMPLOYEE' && !selectedManagerEmail;
  const nameError = submitted && !name.trim() ? 'Full name is required' : null;
  const emailError = submitted && !isValidEmail(email) ? 'Valid email is required' : null;
  const passwordError =
    submitted && !isEditing && password.length < 6 ? 'Initial password must be at least 6 characters' : null;

  const handleSave = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    setSaveError('');
    if (!name.trim()) return setSaveError('Full Name is required.');
    if (!isValidEmail(email)) return setSaveError('Please enter a valid work email address.');
    if (!isEditing && password.length < 6) return setSaveError('Initial password must be at least 6 characters.');
    if (isEditing && password && password.length < 6) return setSaveError('New password must be at least 6 characters.');

    const normalizedEmail = email.trim().toLowerCase();
    const mgr = role === 'EMPLOYEE' ? managerOptions.find((u) => u.email === selectedManagerEmail) : null;
    const payload = {
      companyId,
      name: name.trim(),
      email: normalizedEmail,
      password: password || undefined,
      role,
      managerId: mgr ? mgr.email : null,
      managerEmail: mgr ? mgr.email : null,
      reportsTo: mgr ? mgr.name : null,
      // The DB column only holds short bundled-avatar keys; uploaded DPs stay in the browser.
      avatarKey: existingUser?.avatarKey && !/^(data:|blob:)/.test(existingUser.avatarKey) ? existingUser.avatarKey : 'dpEmpAli',
      isActive,
      title: existingUser?.title || `${role} Specialist`,
    };

    setSaving(true);
    try {
      if (isEditing) {
        await updateCompanyUser(existingUser.email, payload);
        if (existingUser.email !== normalizedEmail) setAvatarFor(existingUser.email, null);
        setAvatarFor(normalizedEmail, dp);
      } else {
        await createCompanyUser(payload);
        if (dp) setAvatarFor(normalizedEmail, dp);
      }
      navigate('/admin/employees', {
        state: {
          feedback: {
            tone: 'success',
            title: isEditing ? 'Profile Updated' : 'User Provisioned',
            message: isEditing
              ? `User record for "${payload.name}" updated successfully.`
              : `New user "${payload.name}" created and provisioned.`,
          },
        },
      });
    } catch (err) {
      setSaveError(err.message || 'Failed to save user record to database.');
    } finally {
      setSaving(false);
    }
  };

  const title = routeEmail ? 'Edit User & Role Assignment' : 'Provision New User';

  if (!isLoaded) {
    return (
      <Page eyebrow="Company Admin Portal" title={title} back="/admin/employees">
        <Loader label="Loading user record…" />
      </Page>
    );
  }

  if (routeEmail && !existingUser) {
    return (
      <Page eyebrow="Company Admin Portal" title={title} back="/admin/employees">
        {Boolean(loadError) && <Alert tone="danger">{loadError}</Alert>}
        <EmptyState icon="person" title="User not found" message={`No user with the email ${routeEmail} exists in your company.`} />
      </Page>
    );
  }

  return (
    <Page eyebrow="Company Admin Portal" title={title} back="/admin/employees">
      <InlineFeedback feedback={feedback} />
      {Boolean(loadError) && <Alert tone="danger" title="Could not load company users">{loadError}</Alert>}
      <form onSubmit={handleSave} noValidate>
        <div className="grid-2 align-start">
          <div className="stack">
            <Card title="Set Employee DP (Profile Picture)" subtitle="Admin assigns the initial display picture">
              <div className="dp-row">
                <Avatar name={name || 'New User'} src={dp} size={76} />
                <div className="stack">
                  <input ref={fileRef} type="file" accept="image/*" hidden onChange={handlePickDp} />
                  <div className="row">
                    <Button size="sm" icon="camera" onClick={() => fileRef.current?.click()}>
                      Change Employee DP
                    </Button>
                    {Boolean(dp) && (
                      <Button size="sm" variant="ghost" onClick={() => setDp(null)}>
                        Remove
                      </Button>
                    )}
                  </div>
                  <span className="field-help">Pick an image (max 2 MB). It is stored on this browser.</span>
                </div>
              </div>
            </Card>

            <Card title="Account Credentials">
              <Input label="Full Name *" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Staff Member" error={nameError} />
              <Input
                label="Work Email Address *"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. employee@yourcompany.com"
                autoComplete="off"
                error={emailError}
              />
              <Input
                label={isEditing ? 'New Password' : 'Demo / Initial Password *'}
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isEditing ? 'Leave blank to keep the current password' : 'Enter password'}
                helperText={isEditing ? 'Leave blank to keep the current password.' : `Defaults to "${DEFAULT_PASSWORD}".`}
                error={passwordError}
              />
            </Card>
          </div>

          <div className="stack">
            <Card title="Assign System Access Role" subtitle="Role dictates the portal layout and permissions">
              <div className="role-radio-group" role="radiogroup" aria-label="System access role">
                {SYSTEM_ROLES.map((r) => (
                  <label key={r.id} className={`role-radio ${role === r.id ? 'is-selected' : ''}`}>
                    <input type="radio" name="role" value={r.id} checked={role === r.id} onChange={() => setRole(r.id)} />
                    <span className="role-radio-label">{r.label}</span>
                    <span className="role-radio-desc">{r.desc}</span>
                  </label>
                ))}
              </div>
            </Card>

            <Card title="Organizational Hierarchy">
              {role === 'EMPLOYEE' && (
                <>
                  <span className="field-label">Assigned Reporting Manager</span>
                  {managerOptions.length === 0 ? (
                    <p className="field-help">No managers in your company yet. Create a Manager first.</p>
                  ) : (
                    <ChipGroup>
                      {managerOptions.map((m) => (
                        <Chip
                          key={m.email}
                          label={`${m.name} (${m.role})`}
                          selected={selectedManagerEmail === m.email}
                          onClick={() => setSelectedManagerEmail(m.email)}
                        />
                      ))}
                    </ChipGroup>
                  )}
                  {hasMissingManager && <p className="field-error">! Employee must be assigned to a manager.</p>}
                </>
              )}
              <div className="divider-top">
                <Switch
                  checked={isActive}
                  onChange={setIsActive}
                  label="Account Active Status"
                  description="Deactivated accounts cannot authenticate"
                />
              </div>
            </Card>
          </div>
        </div>

        {Boolean(saveError) && <Alert tone="danger" title="Validation Error">{saveError}</Alert>}
        <div className="form-actions">
          <Button variant="ghost" onClick={() => navigate('/admin/employees')}>
            Cancel
          </Button>
          <Button type="submit" size="lg" loading={saving} icon="checkmark">
            Save User Record
          </Button>
        </div>
      </form>
    </Page>
  );
};

export default EmployeeFormPage;
