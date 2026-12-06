import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { navForRole } from '../navigation/navConfig';
import AppShell from '../components/layout/AppShell';

// Root auth guard (mobile AppNavigator): no session -> /login;
// wrong role for this portal -> that user's own portal home.
export const RequireRole = ({ role }) => {
  const { currentUser, logout } = useAuth();
  const location = useLocation();

  if (!currentUser) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (currentUser.role !== role) {
    return <Navigate to={navForRole(currentUser.role).home} replace />;
  }
  return (
    <AppShell user={currentUser} onLogout={logout}>
      <Outlet />
    </AppShell>
  );
};

// "/" -> login or the signed-in user's portal.
export const HomeRedirect = () => {
  const { currentUser } = useAuth();
  return <Navigate to={currentUser ? navForRole(currentUser.role).home : '/login'} replace />;
};
