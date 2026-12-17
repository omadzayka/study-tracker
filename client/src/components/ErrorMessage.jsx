export default function ErrorMessage({ error, onDismiss }) {
  if (!error) return null;
  const details = error.details ?? [];
  return (
    <div className="error" role="alert">
      <div className="error-row">
        <strong>{error.message}</strong>
        {onDismiss && (
          <button type="button" className="link-button" onClick={onDismiss} aria-label="Dismiss">
            ×
          </button>
        )}
      </div>
      {details.length > 0 && (
        <ul>
          {details.map((d) => (
            <li key={`${d.field}-${d.message}`}>
              {d.field}: {d.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
