import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui';

const NotFoundPage = () => (
  <div className="auth">
    <div className="card" style={{ maxWidth: 420, width: '100%' }}>
      <EmptyState
        icon="alert-circle"
        title="Page not found"
        message="The page you are looking for does not exist."
        action={
          <Link to="/" className="btn btn-primary btn-md" style={{ textDecoration: 'none', marginTop: 8 }}>
            Go to my portal
          </Link>
        }
      />
    </div>
  </div>
);

export default NotFoundPage;
