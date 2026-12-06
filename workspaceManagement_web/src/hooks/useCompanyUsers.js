import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchCompanyUsers } from '../services/adminApi';

// The signed-in user's company roster from MySQL (GET /api/admin/users).
// The mobile HR screens read a legacy local @wms_users list that is now always
// empty; the web uses the real roster so headcount, absences and payroll work.
export const useCompanyUsers = () => {
  const { currentUser } = useAuth();
  const companyId = currentUser?.companyId;
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    if (!companyId) {
      setUsers([]);
      setLoading(false);
      return;
    }
    try {
      setUsers(await fetchCompanyUsers(companyId));
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { users, loading, error, reload };
};

export default useCompanyUsers;
