export function LoadingState() {
  return <p className="muted-copy">Loading…</p>;
}

export function ErrorState({ message }) {
  return <div className="alert alert-error" role="alert">{message}</div>;
}

export function EmptyState({ children }) {
  return <p className="muted-copy">{children}</p>;
}
