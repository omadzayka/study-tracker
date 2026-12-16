import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { getCourse, deleteCourse } from '../api/courses.js';
import { createTask, updateTask, deleteTask } from '../api/tasks.js';
import useTasks from '../hooks/useTasks.js';
import TaskList from '../components/TaskList.jsx';
import TaskForm from '../components/TaskForm.jsx';
import Pagination from '../components/Pagination.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import Loading from '../components/Loading.jsx';

const PAGE_SIZE = 10;

function toPage(raw) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

export default function CoursePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const page = toPage(searchParams.get('page'));

  const [course, setCourse] = useState(null);
  const [courseLoading, setCourseLoading] = useState(true);
  const [courseError, setCourseError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const tasks = useTasks({ course: id, page, limit: PAGE_SIZE });

  useEffect(() => {
    let ignore = false;
    setCourseLoading(true);
    setCourseError(null);
    getCourse(id)
      .then((result) => !ignore && setCourse(result))
      .catch((err) => !ignore && setCourseError(err))
      .finally(() => !ignore && setCourseLoading(false));
    return () => {
      ignore = true;
    };
  }, [id]);

  function goToPage(p) {
    setSearchParams(p === 1 ? {} : { page: String(p) });
  }

  async function handleCreateTask(task) {
    await createTask(task);
    if (page !== 1) goToPage(1);
    else tasks.reload();
  }

  async function handleStatusChange(task, newStatus) {
    setBusyId(task.id);
    setActionError(null);
    try {
      tasks.replaceTask(await updateTask(task.id, { status: newStatus }));
    } catch (err) {
      setActionError(err);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteTask(task) {
    if (!window.confirm(`Delete the task "${task.title}"?`)) return;
    setBusyId(task.id);
    setActionError(null);
    try {
      await deleteTask(task.id);
      if (tasks.data.items.length === 1 && page > 1) goToPage(page - 1);
      else tasks.reload();
    } catch (err) {
      setActionError(err);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteCourse() {
    if (!window.confirm(`Delete the course ${course.code}?`)) return;
    setBusyId(course.id);
    setActionError(null);
    try {
      await deleteCourse(course.id);
      navigate('/', { replace: true });
    } catch (err) {
      setActionError(err); // 409 when the course still has tasks
      setBusyId(null);
    }
  }

  if (courseLoading) return <Loading text="Loading course…" />;

  if (courseError) {
    return (
      <div className="narrow">
        <ErrorMessage error={courseError} />
        <Link to="/">← Back to all tasks</Link>
      </div>
    );
  }

  return (
    <div className="layout">
      <section className="main-column">
        <Link to="/">← All tasks</Link>
        <div className="course-heading">
          <h1>
            <span className="code">{course.code}</span> {course.name}
          </h1>
          <button
            type="button"
            className="danger"
            disabled={busyId === course.id}
            onClick={handleDeleteCourse}
          >
            Delete course
          </button>
        </div>

        <ErrorMessage error={actionError} onDismiss={() => setActionError(null)} />

        {tasks.loading ? (
          <Loading text="Loading tasks…" />
        ) : tasks.error ? (
          <ErrorMessage error={tasks.error} />
        ) : (
          <>
            <TaskList
              tasks={tasks.data.items}
              showCourse={false}
              busyId={busyId}
              onStatusChange={handleStatusChange}
              onDelete={handleDeleteTask}
            />
            <Pagination
              page={tasks.data.page}
              limit={tasks.data.limit}
              total={tasks.data.total}
              onPageChange={goToPage}
            />
          </>
        )}
      </section>

      <aside className="side-column">
        <TaskForm fixedCourseId={course.id} onCreate={handleCreateTask} />
      </aside>
    </div>
  );
}
