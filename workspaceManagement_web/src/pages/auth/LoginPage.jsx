import { useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import { navForRole } from '../../navigation/navConfig';
import { isValidPassword } from '../../utils/validation';
import { Alert, Button, Icon, IconButton, Input, Modal } from '../../components/ui';

// Web port of screens/auth/LoginScreen.js: email + password with inline
// validation, "Remember this device", "Forgot Password?" and the
// "Accounts Are Issued, Not Self-Registered" notice.
const LoginPage = () => {
  const { currentUser, login } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberDevice, setRememberDevice] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [forgotOpen, setForgotOpen] = useState(false);
  const passwordRef = useRef(null);

  if (currentUser) {
    return <Navigate to={navForRole(currentUser.role).home} replace />;
  }

  const passwordHasError = password.length > 0 && !isValidPassword(password);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setLoading(true);
    const res = await login(email, password, rememberDevice);
    setLoading(false);
    if (!res.success) setErrorMessage(res.error);
  };

  return (
    <div className="auth">
      <IconButton
        className="auth-theme"
        icon={isDark ? 'sun' : 'moon'}
        label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        onClick={toggleTheme}
      />

      <div className="auth-column">
        <div className="auth-brand anim-1">
          <span className="auth-logo" aria-hidden="true">
            <span /><span /><span /><span />
          </span>
          <h1>Workforce Management System</h1>
          <p>Multi-Company Workforce Administration Platform</p>
          <span className="auth-pill">
            <span className="auth-pill-dot" /> Secure Enterprise Session
          </span>
        </div>

        <form className="card auth-card anim-2" onSubmit={handleSubmit} noValidate>
          <h2>Sign In to Workspace</h2>
          <p className="card-subtitle auth-desc">Enter your enterprise credentials to access your portal</p>

          {Boolean(errorMessage) && <Alert tone="danger">{errorMessage}</Alert>}

          <Input
            label="Work Email Address"
            type="email"
            autoComplete="username"
            autoFocus
            placeholder="e.g. admin@yourcompany.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errorMessage) setErrorMessage('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !password) {
                e.preventDefault();
                passwordRef.current?.focus();
              }
            }}
          />
          <Input
            ref={passwordRef}
            label="Account Password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errorMessage) setErrorMessage('');
            }}
            error={passwordHasError ? 'Password must be at least 6 characters' : null}
          />

          <div className="row-between auth-options">
            <label className="checkbox">
              <input
                type="checkbox"
                checked={rememberDevice}
                onChange={(e) => setRememberDevice(e.target.checked)}
              />
              <span>Remember this device</span>
            </label>
            <button type="button" className="link-btn" onClick={() => setForgotOpen(true)}>
              Forgot Password?
            </button>
          </div>

          <Button type="submit" size="lg" icon="chevron-forward" iconPosition="right" loading={loading} fullWidth>
            Sign In
          </Button>
        </form>

        <div className="card auth-info anim-3">
          <span className="auth-info-icon">
            <Icon name="shield-checkmark" size={18} />
          </span>
          <h3>Accounts Are Issued, Not Self-Registered</h3>
          <p>
            WMS accounts are created by your company&rsquo;s Administrator. New companies are onboarded by
            our Super Admin, who provisions the Company Admin login. Contact{' '}
            <strong>superadmin@wms.com</strong> to register your company.
          </p>
        </div>
      </div>

      <Modal
        open={forgotOpen}
        title="Password Recovery"
        onClose={() => setForgotOpen(false)}
        width={400}
        footer={<Button onClick={() => setForgotOpen(false)}>OK</Button>}
      >
        <p className="text-secondary">
          For account password recovery, please contact your Company Administrator.
        </p>
      </Modal>
    </div>
  );
};

export default LoginPage;
