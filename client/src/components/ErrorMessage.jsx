// Shows the server's message and, for a validation error, the field messages under it.
function ErrorMessage({ error }) {
  if (!error) return null;

  const details = Array.isArray(error.details) ? error.details : [];

  return (
    <div className="error" role="alert">
      <p>{error.message}</p>
      {details.length > 0 && (
        <ul>
          {details.map((detail, index) => (
            <li key={index}>{detail.message}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default ErrorMessage;