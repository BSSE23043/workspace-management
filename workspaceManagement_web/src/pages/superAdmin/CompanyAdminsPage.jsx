import { useCallback, useEffect, useRef, useState } from 'react';
import { createCompanyAdmin, deleteCompanyAdmin, fetchCompanyAdmins } from '../../services/superAdminApi';
import { isValidEmail, isValidPassword } from '../../utils/validation';
import { formatDate } from '../../utils/dates';
import { Page } from '../../components/layout/AppShell';
import {
  Alert,
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  IconButton,
  Input,
  InlineFeedback,
  Loader,
  Modal,
  useInlineFeedback,
} from '../../components/ui';

// Web port of CompanyAdminsScreen: create a Company Admin (transactional
// `companies` + ADMIN `users` row on the backend) and remove existing ones.
const EMPTY_FORM = { companyName: '', adminName: '', email: '', password: '' };

const CompanyAdminsPage = () => {
  const { feedback, showFeedback } = useInlineFeedback();
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [errorMessage, setErrorMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState(null);
  const [toRemove, setToRemove] = useState(null);
  const [removing, setRemoving] = useState(false);
  const emailRef = useRef(null);

  const loadAdmins = useCallback(async () => {
    try {
      setAdmins(await fetchCompanyAdmins());
      setLoadError('');
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins]);

  const setField = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    if (errorMessage) setErrorMessage('');
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.companyName.trim()) return setErrorMessage('Please enter the company name');
    if (!form.adminName.trim()) return setErrorMessage('Please enter the admin full name');
    if (!isValidEmail(form.email)) return setErrorMessage('Please enter a valid work email address');
    if (!isValidPassword(form.password)) return setErrorMessage('Password must be at least 6 characters');

    setSaving(true);
    try {
      const res = await createCompanyAdmin({
        companyName: form.companyName.trim(),
        adminName: form.adminName.trim(),
        email: form.email.toLowerCase().trim(),
        password: form.password,
      });
      setCreated({ name: res.admin?.name || form.adminName.trim(), email: res.admin?.email || form.email, password: form.password, company: form.companyName.trim() });
      setForm(EMPTY_FORM);
      loadAdmins();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to create Company Admin');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    setRemoving(true);
    try {
      await deleteCompanyAdmin(toRemove.email);
      showFeedback('success', 'Company Admin Removed', `${toRemove.name} can no longer log in.`);
      setToRemove(null);
      loadAdmins();
    } catch (err) {
      showFeedback('danger', 'Remove Failed', err.message || 'Could not remove Company Admin.');
    } finally {
      setRemoving(false);
    }
  };

  const passwordError = form.password.length > 0 && !isValidPassword(form.password)
    ? 'Password must be at least 6 characters'
    : null;

  return (
    <Page eyebrow="Super Admin Portal" title="Company Admins" subtitle="Provision and remove Company Admin accounts.">
      <InlineFeedback feedback={feedback} />
      <div className="split">
        <Card
          title="+ Add Company Admin"
          subtitle="When a new company registers with WMS, create their Company Admin account here. The company then manages its own employees from that account."
        >
          <form onSubmit={handleAdd} noValidate>
            {Boolean(errorMessage) && <Alert tone="danger">{errorMessage}</Alert>}
            <Input label="Company Name *" placeholder="e.g. Zafar Corp" value={form.companyName} onChange={setField('companyName')} />
            <Input
              label="Admin Full Name *"
              placeholder="e.g. Ahmed Khan"
              value={form.adminName}
              onChange={setField('adminName')}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), emailRef.current?.focus())}
            />
            <Input
              ref={emailRef}
              label="Admin Email Address *"
              type="email"
              placeholder="e.g. admin@zafarcorp.com"
              value={form.email}
              onChange={setField('email')}
            />
            <Input
              label="Initial Password *"
              type="password"
              autoComplete="new-password"
              placeholder="At least 6 characters"
              value={form.password}
              onChange={setField('password')}
              error={passwordError}
            />
            <Button type="submit" icon="add" loading={saving} fullWidth>
              Create Company Admin
            </Button>
          </form>
        </Card>

        <Card title={`Provisioned Company Admins (${admins.length})`} padded={false}>
          {loading ? (
            <Loader label="Loading Company Admins…" />
          ) : loadError ? (
            <div style={{ padding: 16 }}>
              <Alert tone="danger" title="Could not load Company Admins">{loadError}</Alert>
            </div>
          ) : admins.length === 0 ? (
            <EmptyState icon="people" title="No Company Admins yet" message="Create one using the form." />
          ) : (
            <ul className="list list-padded">
              {admins.map((a) => (
                <li key={a.id || a.email} className="list-item">
                  <Avatar name={a.name} size={38} />
                  <div className="list-item-main">
                    <div className="list-item-title truncate">{a.name}</div>
                    <div className="list-item-accent truncate">{a.companyName || 'Unassigned Company'}</div>
                    <div className="list-item-sub truncate">
                      {a.email}
                      {a.createdAt ? ` • added ${formatDate(String(a.createdAt).slice(0, 10))}` : ''}
                    </div>
                  </div>
                  <IconButton icon="trash" label={`Remove ${a.name}`} className="icon-btn-danger" onClick={() => setToRemove(a)} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Modal
        open={Boolean(created)}
        title="Company Admin Created"
        onClose={() => setCreated(null)}
        width={420}
        footer={<Button onClick={() => setCreated(null)}>OK</Button>}
      >
        {created && (
          <div className="stack">
            <p className="text-secondary">
              <strong>{created.name}</strong> can now log in to the <strong>{created.company}</strong> admin portal with:
            </p>
            <dl className="credential-box">
              <div><dt>Email</dt><dd>{created.email}</dd></div>
              <div><dt>Password</dt><dd>{created.password}</dd></div>
            </dl>
            <p className="field-help">Share these credentials securely; they will not be shown again.</p>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(toRemove)}
        title="Remove Company Admin"
        message={toRemove ? `Are you sure you want to remove ${toRemove.name} (${toRemove.email})? They will no longer be able to log in.` : ''}
        confirmLabel="Remove"
        tone="danger"
        loading={removing}
        onCancel={() => setToRemove(null)}
        onConfirm={handleRemove}
      />
    </Page>
  );
};

export default CompanyAdminsPage;
