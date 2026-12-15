import { Link } from 'react-router';
import { STATUSES, STATUS_LABELS } from '../statuses.js';

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString() : null;
}

// One task: title, course link, due date, a status select and a delete button.
// showCourse is false on the course page, where every task has the same course.
function TaskItem({ task, busy, showCourse = true, onStatusChange, onDelete }) {
  const due = formatDate(task.dueDate);

  return (
    <li className={`task task-${task.status}`}>
      <div className="task-info">
        <strong>{task.title}</strong>
        <span>
          {showCourse && <Link to={`/courses/${task.course.id}`}>{task.course.code}</Link>}
          {showCourse && due && ' · '}
          {due && `due ${due}`}
        </span>
      </div>
      <div className="task-actions">
        <select
          aria-label={`Status of ${task.title}`}
          value={task.status}
          disabled={busy}
          onChange={(event) => onStatusChange(task, event.target.value)}
        >
          {STATUSES.map((value) => (
            <option key={value} value={value}>
              {STATUS_LABELS[value]}
            </option>
          ))}
        </select>
        <button type="button" disabled={busy} onClick={() => onDelete(task)}>
          Delete
        </button>
      </div>
    </li>
  );
}

export default TaskItem;