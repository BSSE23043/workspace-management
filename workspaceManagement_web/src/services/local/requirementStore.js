import { STORAGE_KEYS, getItem, setItem } from '../storage';

// Port of the mobile requirementService (@wms_requirements): the manager's
// client requirements, milestones and broadcasts.
export const loadRequirements = () => {
  const stored = getItem(STORAGE_KEYS.REQUIREMENTS, []);
  return Array.isArray(stored) ? stored : [];
};

export const saveRequirements = (requirements) => setItem(STORAGE_KEYS.REQUIREMENTS, requirements);

const findReq = (list, reqId) => list.find((r) => r.id === reqId);

// Keeps completed / total / progress in step with the milestone list.
const recount = (req) => {
  const done = req.milestones.filter((m) => m.isCompleted).length;
  req.completedMilestones = done;
  req.totalMilestones = req.milestones.length;
  req.progressPercent = req.totalMilestones > 0 ? Math.round((done / req.totalMilestones) * 100) : 0;
};

const mutate = (reqId, fn) => {
  const list = loadRequirements();
  const req = findReq(list, reqId);
  if (req) {
    req.milestones = req.milestones || [];
    req.broadcasts = req.broadcasts || [];
    req.clarificationReplies = req.clarificationReplies || [];
    fn(req);
  }
  return saveRequirements(list);
};

export const addRequirement = ({
  title,
  organization = '',
  clientRepresentative = '',
  clientId = null,
  clientEmail = '',
  contractDeadline,
  initialMilestones = ['System Architecture Sign-Off', 'Alpha Build Release'],
}) => {
  const list = loadRequirements();
  const id = `REQ-${Math.floor(100 + Math.random() * 900)}`;
  const milestones = initialMilestones.map((m, idx) => ({
    id: `m_${Date.now()}_${idx}`,
    title: typeof m === 'string' ? m : m.title,
    isCompleted: false,
  }));
  list.unshift({
    id,
    code: id,
    title,
    organization,
    clientRepresentative,
    clientId,
    clientEmail,
    contractDeadline,
    lifecycleState: 'IN_PROGRESS',
    completedMilestones: 0,
    totalMilestones: milestones.length,
    progressPercent: 0,
    milestones,
    privateLinkedTasks: [],
    broadcasts: [],
    clarificationReplies: [],
  });
  return saveRequirements(list);
};

export const toggleMilestone = ({ reqId, milestoneId }) =>
  mutate(reqId, (req) => {
    const ms = req.milestones.find((m) => m.id === milestoneId);
    if (ms) ms.isCompleted = !ms.isCompleted;
    recount(req);
  });

export const addMilestone = ({ reqId, title }) =>
  mutate(reqId, (req) => {
    if (!title) return;
    req.milestones.push({ id: `m_${Date.now()}`, title, isCompleted: false });
    recount(req);
  });

export const removeMilestone = ({ reqId, milestoneId }) =>
  mutate(reqId, (req) => {
    req.milestones = req.milestones.filter((m) => m.id !== milestoneId);
    recount(req);
  });

export const publishBroadcast = ({ reqId, author, content }) =>
  mutate(reqId, (req) => {
    if (!content) return;
    req.broadcasts.unshift({
      id: `bc_${Date.now()}`,
      time: 'Just now',
      createdAt: Date.now(),
      author: author || 'Engineering Management',
      content,
    });
  });

export const addClientClarificationReply = ({ reqId, author, content }) =>
  mutate(reqId, (req) => {
    if (!content) return;
    req.clarificationReplies.unshift({
      id: `cr_${Date.now()}`,
      time: 'Just now',
      createdAt: Date.now(),
      author: author || 'Client Representative',
      content,
    });
  });

export const removeRequirement = ({ reqId }) => saveRequirements(loadRequirements().filter((r) => r.id !== reqId));

export const updateLifecycleState = ({ reqId, lifecycleState }) =>
  mutate(reqId, (req) => {
    req.lifecycleState = lifecycleState;
  });
