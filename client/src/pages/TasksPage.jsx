import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { createTask, deleteTask, listTasks, updateTask } from '../api/tasks.js';
import { createCourse, listCourses } from '../api/courses.js';
import { STATUSES } from '../statuses.js';
import TaskFilters from '../components/TaskFilters.jsx';
import TaskItem from '../components/TaskItem.jsx';
import TaskForm from '../components/TaskForm.jsx';
import Pagination from '../components/Pagination.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import CoursePanel from '../components/CoursePanel.jsx';

const LIMIT = 10;

// Reads the filters from the URL, so a refresh or a bookmark keeps them (/?status=todo&page=2).
function readFilters(searchParams) {
  const status = searchParams.get('status') ?? '';
  const page = Number(searchParams.get('page'));
  return {
    status: STATUSES.includes(status) ? status : '',
    course: searchParams.get('course') ?? '',
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

function TasksPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { status, course, page } = readFilters(searchParams);

  const [list, setList] = useState({ key: null, data: null, error: null });
  const [courses, setCourses] = useState({ items: [], error: null });
  const [refreshKey, setRefreshKey] = useState(0);
  const [coursesKey, setCoursesKey] = useState(0);
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState(null);

  // Identifies the request that belongs to the current filters; while it is not answered we are loading.
  const requestKey = `${status}|${course}|${page}|${refreshKey}`;
  const loading = list.key !== requestKey;

  useEffect(() => {
    const controller = new AbortController();
    listTasks({ status, course, page, limit: LIMIT }, controller.signal)
      .then((data) => setList({ key: requestKey, data, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setList({ key: requestKey, data: null, error });
        }
      });
    // A newer request cancels the older one, so a slow old answer can never overwrite a new one.
    return () => controller.abort();
  }, [status, course, page, requestKey]);

  useEffect(() => {
    const controller = new AbortController();
    listCourses(controller.signal)
      .then((items) => setCourses({ items, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setCourses({ items: [], error });
        }
      });
    return () => controller.abort();
  }, [coursesKey]);

  // Writes the filters into the URL; empty values are left out.
  function setFilters(next) {
    const params = new URLSearchParams();
    for (const [name, value] of Object.entries(next)) {
      if (value && !(name === 'page' && value === 1)) {
        params.set(name, String(value));
      }
    }
    setSearchParams(params);
  }

  function refresh() {
    setRefreshKey((key) => key + 1);
  }

  async function handleCreate(task) {
    await createTask(task);
    // The new task is the newest one, so show the first page.
    if (page !== 1) {
      setFilters({ status, course, page: 1 });
    }
    refresh();
  }

  async function handleCreateCourse(course) {
    await createCourse(course);
    // Reload the courses, so the new one appears in the list, the filter and the task form.
    setCoursesKey((key) => key + 1);
  }

  async function runAction(task, action) {
    setBusyId(task.id);
    setActionError(null);
    try {
      await action();
      refresh();
    } catch (error) {
      setActionError({ title: task.title, error });
    } finally {
      setBusyId(null);
    }
  }

  function handleStatusChange(task, newStatus) {
    runAction(task, () => updateTask(task.id, { status: newStatus }));
  }

  function handleDelete(task) {
    if (!window.confirm(`Delete the task "${task.title}"?`)) return;
    runAction(task, async () => {
      await deleteTask(task.id);
      // The last task of the last page was deleted: go one page back.
      if (list.data && list.data.items.length === 1 && page > 1) {
        setFilters({ status, course, page: page - 1 });
      }
    });
  }

  const data = list.data;

  return (
    <div className="layout">
      <section>
        <h2>Tasks</h2>
        <TaskFilters
          status={status}
          course={course}
          courses={courses.items}
          onChange={(filters) => setFilters({ ...filters, page: 1 })}
        />
        <ErrorMessage error={courses.error} />
        {actionError && (
          <div>
            <p className="error">Could not change "{actionError.title}":</p>
            <ErrorMessage error={actionError.error} />
          </div>
        )}

        {loading && <p>Loading tasks...</p>}
        {!loading && list.error && <ErrorMessage error={list.error} />}
        {!loading && data && data.items.length === 0 && <p>No tasks found.</p>}
        {!loading && data && data.items.length > 0 && (
          <ul className="task-list">
            {data.items.map((task) => (
              <TaskItem
                key={task.id}
                task={task}
                busy={busyId === task.id}
                onStatusChange={handleStatusChange}
                onDelete={handleDelete}
              />
            ))}
          </ul>
        )}
        {data && data.total > 0 && (
          <Pagination
            page={data.page}
            limit={data.limit}
            total={data.total}
            disabled={loading}
            onPageChange={(nextPage) => setFilters({ status, course, page: nextPage })}
          />
        )}
      </section>

      <aside className="sidebar">
        <TaskForm courses={courses.items} onCreate={handleCreate} />
        <CoursePanel courses={courses.items} onCreate={handleCreateCourse} />
      </aside>
    </div>
  );
}

export default TasksPage;