export default function ResourceState({
  children,
  emptyMessage,
  error,
  onRetry,
  status,
}) {
  if (status === "loading") {
    return (
      <div className="resource-state" role="status">
        <span className="loading-indicator" aria-hidden="true" />
        <span>Loading data…</span>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="resource-state resource-error" role="alert">
        <span>{error || "Unable to load this information."}</span>
        {onRetry && (
          <button type="button" className="text-button" onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
    );
  }

  if (status === "empty") {
    return <div className="resource-state resource-empty">{emptyMessage}</div>;
  }

  return children;
}
