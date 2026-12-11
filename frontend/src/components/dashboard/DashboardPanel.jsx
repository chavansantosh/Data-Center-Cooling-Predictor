export default function DashboardPanel({
  action,
  children,
  className = "",
  description,
  id,
  title,
}) {
  return (
    <section
      className={`dashboard-panel${className ? ` ${className}` : ""}`}
      id={id}
    >
      {(title || description || action) && (
        <div className="panel-heading">
          <div>
            {title && <h2>{title}</h2>}
            {description && <p>{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
