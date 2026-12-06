import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { fetchClientRequirements } from '../../services/requirementApi';

// The logged-in client's requirements from MySQL (GET /api/requirements).
// The backend only returns requirements scoped to this client's email.
const useClientRequirements = () => {
  const { currentUser } = useAuth();
  const email = currentUser?.email;
  const [requirements, setRequirements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    if (!email) {
      setLoading(false);
      return;
    }
    try {
      setRequirements(await fetchClientRequirements(email));
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load your requirements.');
    } finally {
      setLoading(false);
    }
  }, [email]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { requirements, setRequirements, loading, error, reload };
};

export default useClientRequirements;
