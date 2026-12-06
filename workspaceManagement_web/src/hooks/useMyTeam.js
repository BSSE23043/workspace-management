import { useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import useCompanyUsers from './useCompanyUsers';

// Direct reports of the signed-in manager (users.manager_email = me).
export const useMyTeam = () => {
  const { currentUser } = useAuth();
  const { users, loading, error, reload } = useCompanyUsers();
  const me = currentUser?.id || currentUser?.email;
  const team = useMemo(() => users.filter((u) => u.managerId === me && u.isActive !== false), [users, me]);
  const teamIds = useMemo(() => team.map((u) => u.id), [team]);
  return { users, team, teamIds, loading, error, reload };
};

export default useMyTeam;
