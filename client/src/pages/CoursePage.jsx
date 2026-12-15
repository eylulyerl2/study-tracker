import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { deleteCourse, getCourse } from '../api/courses.js';
import { createTask, deleteTask, listTasks, updateTask } from '../api/tasks.js';
import TaskItem from '../components/TaskItem.jsx';
import TaskForm from '../components/TaskForm.jsx';
import Pagination from '../components/Pagination.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

const LIMIT = 10;

// /courses/:id – one course with its tasks. Opening this address directly or refreshing it works:
// the page only needs the id from the URL and loads everything else from the API.
function CoursePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const pageParam = Number(searchParams.get('page'));
  const page = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;

  const [course, setCourse] = useState({ id: null, data: null, error: null });
  const [tasks, setTasks] = useState({ key: null, data: null, error: null });
  const [refreshKey, setRefreshKey] = useState(0);
  const [busyId, setBusyId] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState(null);

  const tasksKey = `${id}|${page}|${refreshKey}`;

  useEffect(() => {
    const controller = new AbortController();
    getCourse(id, controller.signal)
      .then((data) => setCourse({ id, data, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setCourse({ id, data: null, error });
        }
      });
    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    const controller = new AbortController();
    listTasks({ course: id, page, limit: LIMIT }, controller.signal)
      .then((data) => setTasks({ key: tasksKey, data, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setTasks({ key: tasksKey, data: null, error });
        }
      });
    return () => controller.abort();
  }, [id, page, tasksKey]);

  function refresh() {
    setRefreshKey((key) => key + 1);
  }

  function goToPage(nextPage) {
    setSearchParams(nextPage > 1 ? { page: String(nextPage) } : {});
  }

  async function handleCreateTask(task) {
    await createTask(task);
    goToPage(1);
    refresh();
  }

  async function runAction(task, action) {
    setBusyId(task.id);
    setActionError(null);
    try {
      await action();
      refresh();
    } catch (error) {
      setActionError(error);
    } finally {
      setBusyId(null);
    }
  }

  function handleStatusChange(task, status) {
    runAction(task, () => updateTask(task.id, { status }));
  }

  function handleDeleteTask(task) {
    if (!window.confirm(`Delete the task "${task.title}"?`)) return;
    runAction(task, async () => {
      await deleteTask(task.id);
      if (tasks.data && tasks.data.items.length === 1 && page > 1) {
        goToPage(page - 1);
      }
    });
  }

  async function handleDeleteCourse() {
    if (!window.confirm(`Delete the course ${course.data.code}?`)) return;
    setDeleting(true);
    setActionError(null);
    try {
      await deleteCourse(id);
      navigate('/', { replace: true });
    } catch (error) {
      // For example the 409: "Course WEB101 still has 6 task(s). Delete its tasks first."
      setActionError(error);
      setDeleting(false);
    }
  }

  if (course.id !== id) return <p>Loading course...</p>;
  if (course.error) {
    return (
      <section>
        <ErrorMessage error={course.error} />
        <p>
          <Link to="/">Back to the tasks</Link>
        </p>
      </section>
    );
  }

  const loadingTasks = tasks.key !== tasksKey;
  const data = tasks.data;

  return (
    <div className="layout">
      <section>
        <p>
          <Link to="/">← All tasks</Link>
        </p>
        <div className="course-header">
          <h2>
            {course.data.code}: {course.data.name}
          </h2>
          <button type="button" onClick={handleDeleteCourse} disabled={deleting}>
            {deleting ? 'Deleting...' : 'Delete course'}
          </button>
        </div>
        <ErrorMessage error={actionError} />

        {loadingTasks && <p>Loading tasks...</p>}
        {!loadingTasks && tasks.error && <ErrorMessage error={tasks.error} />}
        {!loadingTasks && data && data.items.length === 0 && <p>This course has no tasks.</p>}
        {!loadingTasks && data && data.items.length > 0 && (
          <ul className="task-list">
            {data.items.map((task) => (
              <TaskItem
                key={task.id}
                task={task}
                showCourse={false}
                busy={busyId === task.id}
                onStatusChange={handleStatusChange}
                onDelete={handleDeleteTask}
              />
            ))}
          </ul>
        )}
        {data && data.total > 0 && (
          <Pagination
            page={data.page}
            limit={data.limit}
            total={data.total}
            disabled={loadingTasks}
            onPageChange={goToPage}
          />
        )}
      </section>

      <aside className="sidebar">
        <TaskForm courses={[]} fixedCourseId={id} onCreate={handleCreateTask} />
      </aside>
    </div>
  );
}

export default CoursePage;