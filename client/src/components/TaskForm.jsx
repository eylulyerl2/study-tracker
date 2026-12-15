import { useState } from 'react';
import ErrorMessage from './ErrorMessage.jsx';

const EMPTY = { title: '', course: '', dueDate: '' };

// Creates a task. On the course page the course is fixed (fixedCourseId) and the select is hidden.
function TaskForm({ courses, fixedCourseId = null, onCreate }) {
  const [values, setValues] = useState(EMPTY);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  function change(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    // An unselected course is left out, so the server answers "course is required".
    const task = { title: values.title, course: fixedCourseId ?? (values.course || undefined) };
    if (values.dueDate) {
      task.dueDate = values.dueDate;
    }

    try {
      await onCreate(task);
      setValues(EMPTY);
    } catch (err) {
      // For example "Validation failed" with the field messages, or "Course ... not found".
      setError(err);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="panel form" onSubmit={handleSubmit}>
      <h2>New task</h2>
      <label>
        Title
        <input value={values.title} onChange={(event) => change('title', event.target.value)} maxLength={120} />
      </label>
      {!fixedCourseId && (
        <label>
          Course
          <select value={values.course} onChange={(event) => change('course', event.target.value)}>
            <option value="">Choose a course</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.code}: {course.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Due date (optional)
        <input type="date" value={values.dueDate} onChange={(event) => change('dueDate', event.target.value)} />
      </label>
      <ErrorMessage error={error} />
      <button type="submit" disabled={submitting}>
        {submitting ? 'Saving...' : 'Add task'}
      </button>
    </form>
  );
}

export default TaskForm;