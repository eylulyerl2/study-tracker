import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { listTasks } from '../api/tasks.js';

// First version: shows that the client reaches the API through /api. Filters, pagination and
// the forms come in the next step.
function TasksPage() {
  const [state, setState] = useState({ loading: true, error: null, data: null });

  useEffect(() => {
    const controller = new AbortController();
    listTasks({}, controller.signal)
      .then((data) => setState({ loading: false, error: null, data }))
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setState({ loading: false, error: error.message, data: null });
        }
      });
    return () => controller.abort();
  }, []);

  if (state.loading) return <p>Loading tasks...</p>;
  if (state.error) return <p className="error">{state.error}</p>;

  return (
    <section>
      <h2>Tasks ({state.data.total})</h2>
      <ul>
        {state.data.items.map((task) => (
          <li key={task.id}>
            {task.title} – <Link to={`/courses/${task.course.id}`}>{task.course.code}</Link> ({task.status})
          </li>
        ))}
      </ul>
    </section>
  );
}

export default TasksPage;