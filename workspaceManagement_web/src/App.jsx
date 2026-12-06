import { useState } from 'react';
import { AppShell, Page } from './components/layout/AppShell';
import {
  Alert,
  Badge,
  Button,
  Card,
  Chip,
  ChipGroup,
  ConfirmDialog,
  EmptyState,
  Input,
  ProgressBar,
  Segmented,
  Select,
  StatCard,
  StatGrid,
  StatusBadge,
  Switch,
  TextArea,
  useToast,
} from './components/ui';
import { ROLES, ROLE_THEMES } from './theme/roles';

// Temporary UI-kit preview: renders every shared component inside the real
// app shell, with a role switcher to check each portal's palette.
// Replaced by the router + login screen in the next step.
const App = () => {
  const toast = useToast();
  const [role, setRole] = useState(ROLES.ADMIN);
  const [tab, setTab] = useState('all');
  const [segment, setSegment] = useState('company');
  const [toggle, setToggle] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const demoUser = { name: 'Preview User', role, companyName: 'Global Research Trends' };

  return (
    <AppShell user={demoUser} onLogout={() => toast.info('Logout', 'Wired up in the next step.')}>
      <Page
        eyebrow="UI kit preview"
        title="Shared components"
        subtitle="Every building block the portals use, in the active role's palette."
        actions={<Button icon="add">Primary action</Button>}
      >
        <Card title="Role palette" subtitle="Same colours as the mobile app">
          <ChipGroup>
            {Object.keys(ROLE_THEMES).map((r) => (
              <Chip key={r} label={ROLE_THEMES[r].roleLabel} selected={role === r} onClick={() => setRole(r)} />
            ))}
          </ChipGroup>
        </Card>

        <StatGrid>
          <StatCard label="Total Headcount" value="24" icon="people" hint="Across all roles" />
          <StatCard label="Checked-In" value="18" icon="checkmark-circle" tone="success" />
          <StatCard label="Pending Leave" value="2" icon="calendar" tone="warning" />
          <StatCard label="Conflicts" value="1" icon="alert-triangle" tone="danger" />
        </StatGrid>

        <div className="grid-2">
          <Card title="Buttons">
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <Button>Primary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="soft">Soft</Button>
              <Button variant="success" icon="checkmark">Approve</Button>
              <Button variant="dangerSoft" icon="close">Reject</Button>
              <Button variant="danger" onClick={() => setConfirmOpen(true)}>Delete…</Button>
              <Button loading>Saving</Button>
              <Button size="sm" variant="ghost">Ghost sm</Button>
            </div>
          </Card>

          <Card title="Badges & progress">
            <div className="row" style={{ flexWrap: 'wrap', marginBottom: 14 }}>
              <StatusBadge status="PENDING" />
              <StatusBadge status="APPROVED" />
              <StatusBadge status="REJECTED" />
              <StatusBadge status="IN_PROGRESS" />
              <Badge tone="primary">Role badge</Badge>
            </div>
            <ProgressBar value={65} showLabel />
          </Card>

          <Card title="Form fields">
            <Input label="Work Email" placeholder="name@company.com" />
            <Input label="Password" type="password" defaultValue="secret12" />
            <Input label="Full Name" defaultValue="Read-only value" locked />
            <Input label="With error" error="Password must be at least 6 characters" />
            <Select
              label="Assign Role"
              placeholder="Select a role"
              options={[{ value: 'EMPLOYEE', label: 'Employee' }, { value: 'MANAGER', label: 'Manager' }]}
            />
            <TextArea label="Reason" placeholder="Explain…" rows={3} />
            <Switch label="Account Active" description="Inactive users cannot sign in" checked={toggle} onChange={setToggle} />
          </Card>

          <Card title="Chips, segments, alerts">
            <ChipGroup>
              <Chip variant="tab" label="All" count={24} selected={tab === 'all'} onClick={() => setTab('all')} />
              <Chip variant="tab" label="Present" count={18} selected={tab === 'present'} onClick={() => setTab('present')} />
              <Chip variant="tab" label="Absent" count={2} selected={tab === 'absent'} onClick={() => setTab('absent')} />
            </ChipGroup>
            <Segmented
              value={segment}
              onChange={setSegment}
              options={[{ value: 'company', label: 'Company-Wide Default' }, { value: 'employee', label: 'Employee Override' }]}
            />
            <Alert tone="warning" title="Deadline conflict">Internal due date is 3 days after the client due date.</Alert>
            <Alert tone="success">Valid numeric deduction rates configured.</Alert>
            <div className="row">
              <Button size="sm" variant="soft" onClick={() => toast.success('Saved', 'Configuration updated.')}>Success toast</Button>
              <Button size="sm" variant="soft" onClick={() => toast.error('Save failed', 'Server unreachable.')}>Error toast</Button>
            </div>
          </Card>
        </div>

        <Card title="Empty state">
          <EmptyState icon="briefcase" title="No tasks yet" message="Tasks assigned to your team will appear here." />
        </Card>
      </Page>

      <ConfirmDialog
        open={confirmOpen}
        title="Remove Company Admin?"
        message="This deletes the admin account. This cannot be undone."
        confirmLabel="Remove"
        tone="danger"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          toast.success('Removed', 'Preview only — nothing was deleted.');
        }}
      />
    </AppShell>
  );
};

export default App;
