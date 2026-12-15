import { STATUSES, STATUS_LABELS } from '../statuses.js';

// Status and course filters. An empty value means "all".
function TaskFilters({ status, course, courses, onChange }) {
  return (
    <div className="filters">
      <label>
        Status
        <select value={status} onChange={(event) => onChange({ status: event.target.value, course })}>
          <option value="">All statuses</option>
          {STATUSES.map((value) => (
            <option key={value} value={value}>
              {STATUS_LABELS[value]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Course
        <select value={course} onChange={(event) => onChange({ status, course: event.target.value })}>
          <option value="">All courses</option>
          {courses.map((item) => (
            <option key={item.id} value={item.id}>
              {item.code}: {item.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

export default TaskFilters;