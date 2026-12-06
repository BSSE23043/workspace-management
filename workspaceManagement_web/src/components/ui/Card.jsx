// Card surface used by every screen (the mobile app's styles.card pattern).
export const Card = ({ title, subtitle, action, children, className = '', padded = true, ...rest }) => (
  <section className={`card ${padded ? '' : 'card-flush'} ${className}`} {...rest}>
    {(title || action) && (
      <header className="card-header">
        <div>
          {title && <h3 className="card-title">{title}</h3>}
          {subtitle && <p className="card-subtitle">{subtitle}</p>}
        </div>
        {action && <div className="card-action">{action}</div>}
      </header>
    )}
    {children}
  </section>
);

export const SectionTitle = ({ children, action }) => (
  <div className="section-title">
    <h2>{children}</h2>
    {action}
  </div>
);

export default Card;
