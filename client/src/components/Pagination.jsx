// Previous / next buttons and "Page 2 of 4 (37 tasks)".
function Pagination({ page, limit, total, disabled, onPageChange }) {
  const pageCount = Math.max(1, Math.ceil(total / limit));

  return (
    <nav className="pagination" aria-label="Pages">
      <button type="button" disabled={disabled || page <= 1} onClick={() => onPageChange(page - 1)}>
        Previous
      </button>
      <span>
        Page {page} of {pageCount} ({total} {total === 1 ? 'task' : 'tasks'})
      </span>
      <button type="button" disabled={disabled || page >= pageCount} onClick={() => onPageChange(page + 1)}>
        Next
      </button>
    </nav>
  );
}

export default Pagination;