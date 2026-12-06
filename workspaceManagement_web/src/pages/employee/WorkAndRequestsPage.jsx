import { useSearchParams } from 'react-router-dom';
import { Page } from '../../components/layout/AppShell';
import { Segmented } from '../../components/ui';
import MyLeavesPanel from './MyLeavesPanel';
import MyTicketsPanel from './MyTicketsPanel';
import MyTasksPanel from './MyTasksPanel';

// Web port of WorkAndRequestsHubScreen: one page with Leave / HR Ticket /
// Sprint Task segments. The segment lives in ?tab= so other pages (dashboard
// tiles, the salary "open a ticket" link) can deep-link to it.
const SEGMENTS = [
  { value: 'leaves', label: 'Leave Requests' },
  { value: 'tickets', label: 'HR Tickets' },
  { value: 'tasks', label: 'Sprint Tasks' },
];

const WorkAndRequestsPage = () => {
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab');
  const tab = SEGMENTS.some((s) => s.value === requested) ? requested : 'leaves';

  return (
    <Page eyebrow="Employee Self-Service" title="Work & Requests">
      <div className="mb-12">
        <Segmented options={SEGMENTS} value={tab} onChange={(value) => setParams({ tab: value }, { replace: true })} />
      </div>
      {tab === 'leaves' && <MyLeavesPanel />}
      {tab === 'tickets' && <MyTicketsPanel />}
      {tab === 'tasks' && <MyTasksPanel />}
    </Page>
  );
};

export default WorkAndRequestsPage;
