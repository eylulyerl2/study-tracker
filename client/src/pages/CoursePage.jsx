import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { getCourse } from '../api/courses.js';

// First version: loads the course of the URL. Its tasks and the delete button come later.
function CoursePage() {
  const { id } = useParams();
  const [state, setState] = useState({ id: null, error: null, course: null });

  useEffect(() => {
    const controller = new AbortController();
    getCourse(id, controller.signal)
      .then((course) => setState({ id, error: null, course }))
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setState({ id, error: error.message, course: null });
        }
      });
    return () => controller.abort();
  }, [id]);

  if (state.id !== id) return <p>Loading course...</p>;
  if (state.error) return <p className="error">{state.error}</p>;

  return (
    <section>
      <h2>
        {state.course.code}: {state.course.name}
      </h2>
    </section>
  );
}

export default CoursePage;