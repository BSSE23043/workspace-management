import { useMemo, useState } from 'react';
import useMyTeam from '../../hooks/useMyTeam';
import { approveLeave, loadLeaves, rejectLeave } from '../../services/local/leaveStore';
import { formatDate } from '../../utils/dates';
import { Page } from '../../components/layout/AppShell';
import { Alert, Badge, Button, Card, Chip, ChipGroup, EmptyState, Icon, Loader, useToast } from '../../components/ui';

// Web port of TeamLeaveRequestsScreen: status tabs and per-request review
// with a mandatory manager comment before approving or rejecting.
const TeamLeaveRequestsPage = () => {
  const toast = useToast();
  const { teamIds, loading, error } = useMyTeam();
  const [leaves, setLeaves] = useState(loadLeaves);
  const [selectedTab, setSelectedTab] = useState('PENDING');
  const [comments, setComments] = useState({});
  const [attemptedId, setAttemptedId] = useState(null);

  const teamLeaves = useMemo(() => leaves.filter((l) => teamIds.includes(l.userId)), [leaves, teamIds]);
  const count = (s) => teamLeaves.filter((l) => l.status === s).length;
  const tabs = [
    { id: 'PENDING', label: 'Pending Review', count: count('PENDING') },
    { id: 'APPROVED', label: 'Approved', count: count('APPROVED') },
    { id: 'REJECTED', label: 'Rejected', count: count('REJECTED') },
  ];
  const filtered = teamLeaves.filter((l) => l.status === selectedTab);

  const decide = (leave, approve) => {
    const comment = (comments[leave.id] || '').trim();
    if (!comment) {
      setAttemptedId(leave.id);
      return;
    }
    setAttemptedId(null);
    if (approve) {
      setLeaves(approveLeave({ leaveId: leave.id, comment }));
      toast.success('Leave Approved', `Leave for ${leave.userName} approved. HR salary calculation updated automatically.`);
    } else {
      setLeaves(rejectLeave({ leaveId: leave.id, comment }));
      toast.info('Leave Rejected', `Leave request for ${leave.userName} rejected.`);
    }
  };

  return (
    <Page eyebrow="Engineering Management" title="Team Leave Requests & Review" back="/manager/team">
      <ChipGroup className="mb-12">
        {tabs.map((t) => (
          <Chip key={t.id} variant="tab" label={t.label} count={t.count} selected={selectedTab === t.id} onClick={() => setSelectedTab(t.id)} />
        ))}
      </ChipGroup>
      {Boolean(error) && <Alert tone="danger" title="Could not load your team">{error}</Alert>}

      {loading ? (
        <Loader label="Loading leave requests…" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="calendar"
          title="Nothing here"
          message={teamIds.length === 0 ? 'No team members are assigned to you yet.' : 'No leave requests in this tab.'}
        />
      ) : (
        <div className="leave-grid">
          {filtered.map((leave) => {
            const comment = comments[leave.id] || '';
            const showError = attemptedId === leave.id && !comment.trim();
            return (
              <Card key={leave.id}>
                <div className="log-top">
                  <div>
                    <div className="list-item-title">{leave.userName}</div>
                    <div className="list-item-accent">{leave.type}</div>
                  </div>
                  <Badge tone="success">{leave.teamOverlapStatus || 'TEAM OVERLAP CHECK: Clear'}</Badge>
                </div>
                <p className="log-details">
                  <span>
                    <Icon name="calendar" size={14} /> {formatDate(leave.startDate)} → {formatDate(leave.endDate)} ({leave.daysCount} Working
                    Days)
                  </span>
                </p>
                <div className="explanation-box">
                  <span className="field-label">Employee Reason:</span>
                  <p>{leave.reason || '—'}</p>
                </div>
                {leave.status === 'PENDING' ? (
                  <div className="mt-8">
                    <label className="field-label" htmlFor={`c-${leave.id}`}>
                      MANAGER REVIEW COMMENT *
                    </label>
                    <input
                      id={`c-${leave.id}`}
                      className={`input ${showError ? 'is-invalid' : ''}`}
                      value={comment}
                      onChange={(e) => {
                        setComments({ ...comments, [leave.id]: e.target.value });
                        if (attemptedId === leave.id) setAttemptedId(null);
                      }}
                      placeholder="e.g. Approved. Sprint backlog covered."
                    />
                    {showError && <p className="field-error">! Review comment is required before approving or rejecting</p>}
                    <div className="row mt-8">
                      <Button variant="success" icon="checkmark" onClick={() => decide(leave, true)}>
                        Approve Leave
                      </Button>
                      <Button variant="danger" icon="close" onClick={() => decide(leave, false)}>
                        Reject Leave
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className={`note-box ${leave.status === 'APPROVED' ? 'tone-success' : 'tone-danger'}`}>
                    Decision Recorded ({leave.status}): {leave.managerReviewComment || 'No comment recorded.'}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </Page>
  );
};

export default TeamLeaveRequestsPage;
