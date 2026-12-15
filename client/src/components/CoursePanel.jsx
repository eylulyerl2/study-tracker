import { useState } from 'react';
import { Link } from 'react-router';
import ErrorMessage from './ErrorMessage.jsx';

const EMPTY = { name: '', code: '' };

// The list of courses (each one links to its own page) and a form to create a new course.
function CoursePanel({ courses, onCreate }) {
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
    try {
      await onCreate({ name: values.name, code: values.code });
      setValues(EMPTY);
    } catch (err) {
      // For example "Duplicate value" with 'code "WEB101" already exists', or "Validation failed".
      setError(err);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="panel">
      <h2>Courses</h2>
      {courses.length === 0 ? (
        <p>No courses yet.</p>
      ) : (
        <ul className="course-list">
          {courses.map((course) => (
            <li key={course.id}>
              <Link to={`/courses/${course.id}`}>
                <strong>{course.code}</strong> {course.name}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <form className="form" onSubmit={handleSubmit}>
        <h3>New course</h3>
        <label>
          Name
          <input value={values.name} onChange={(event) => change('name', event.target.value)} maxLength={80} />
        </label>
        <label>
          Code
          <input
            value={values.code}
            onChange={(event) => change('code', event.target.value)}
            placeholder="e.g. WEB101"
          />
        </label>
        <ErrorMessage error={error} />
        <button type="submit" disabled={submitting}>
          {submitting ? 'Saving...' : 'Add course'}
        </button>
      </form>
    </section>
  );
}

export default CoursePanel;