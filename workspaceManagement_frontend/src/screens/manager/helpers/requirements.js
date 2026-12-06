export const getSelectedRequirement = (requirements, selectedId) => {
  const list = Array.isArray(requirements) ? requirements : [];
  return list.find((requirement) => requirement.id === selectedId) || list[0] || null;
};

export const buildCreateRequirementPayload = ({ title, client, deadline }) => ({
  title: title.trim(),
  clientEmail: client?.email || '',
  deadline,
});

export const getClientReplyCount = (requirement) =>
  (requirement?.clarificationReplies || []).length;

export const getRequirementProgressLabel = (requirement) =>
  `${requirement?.completedMilestones ?? 0}/${
    requirement?.totalMilestones ?? 0
  } Completed • ${requirement?.progressPercent ?? 0}%`;
