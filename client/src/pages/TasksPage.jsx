import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { listCourses, createCourse, deleteCourse } from '../api/courses.js';
import { createTask, updateTask, deleteTask } from '../api/tasks.js';
import useTasks from '../hooks/useTasks.js';
import TaskList, { STATUSES } from '../components/TaskList.jsx';
import TaskForm from '../components/TaskForm.jsx';
import CourseForm from '../components/CourseForm.jsx';
import CourseList from '../components/CourseList.jsx';
import Pagination from '../components/Pagination.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import Loading from '../components/Loading.jsx';

const PAGE_SIZE = 10;

function toPage(raw) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

export default function TasksPage() {
  // Filters live in the URL (?status=&course=&page=) so they survive a refresh.
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get('status') ?? '';
  const course = searchParams.get('course') ?? '';
  const page = toPage(searchParams.get('page'));

  const tasks = useTasks({ status, course, page, limit: PAGE_SIZE });

  const [courses, setCourses] = useState([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [coursesError, setCoursesError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let ignore = false;
    listCourses()
      .then((result) => !ignore && setCourses(result))
      .catch((err) => !ignore && setCoursesError(err))
      .finally(() => !ignore && setCoursesLoading(false));
    return () => {
      ignore = true;
    };
  }, []);

  function updateParams(changes) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [key, value] of Object.entries(changes)) {
        if (value === '' || value === undefined || value === null) next.delete(key);
        else next.set(key, String(value));
      }
      return next;
    });
  }

  async function handleCreateTask(task) {
    await createTask(task); // errors are shown by the form itself
    if (page !== 1) updateParams({ page: '' });
    else tasks.reload();
  }

  async function handleStatusChange(task, newStatus) {
    setBusyId(task.id);
    setActionError(null);
    try {
      const updated = await updateTask(task.id, { status: newStatus });
      if (status && updated.status !== status) tasks.reload(); // it left the filter
      else tasks.replaceTask(updated);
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
      if (tasks.data.items.length === 1 && page > 1) updateParams({ page: page - 1 });
      else tasks.reload();
    } catch (err) {
      setActionError(err);
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateCourse(newCourse) {
    const created = await createCourse(newCourse);
    setCourses((prev) => [...prev, created].sort((a, b) => a.code.localeCompare(b.code)));
  }

  async function handleDeleteCourse(courseToDelete) {
    if (!window.confirm(`Delete the course ${courseToDelete.code}?`)) return;
    setBusyId(courseToDelete.id);
    setActionError(null);
    try {
      await deleteCourse(courseToDelete.id);
      setCourses((prev) => prev.filter((c) => c.id !== courseToDelete.id));
      if (course === courseToDelete.id) updateParams({ course: '', page: '' });
    } catch (err) {
      setActionError(err); // e.g. 409 "Course WEB101 still has 3 task(s)…"
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="layout">
      <section className="main-column">
        <h1>Tasks</h1>

        <div className="filters">
          <label>
            Status
            <select
              value={status}
              onChange={(e) => updateParams({ status: e.target.value, page: '' })}
            >
              <option value="">All</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label>
            Course
            <select
              value={course}
              onChange={(e) => updateParams({ course: e.target.value, page: '' })}
            >
              <option value="">All</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.name}
                </option>
              ))}
            </select>
          </label>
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
              busyId={busyId}
              onStatusChange={handleStatusChange}
              onDelete={handleDeleteTask}
            />
            <Pagination
              page={tasks.data.page}
              limit={tasks.data.limit}
              total={tasks.data.total}
              onPageChange={(p) => updateParams({ page: p === 1 ? '' : p })}
            />
          </>
        )}
      </section>

      <aside className="side-column">
        <TaskForm courses={courses} onCreate={handleCreateTask} />

        <div className="card">
          <h3>Courses</h3>
          {coursesLoading ? (
            <Loading text="Loading courses…" />
          ) : coursesError ? (
            <ErrorMessage error={coursesError} />
          ) : (
            <CourseList courses={courses} busyId={busyId} onDelete={handleDeleteCourse} />
          )}
        </div>

        <CourseForm onCreate={handleCreateCourse} />
      </aside>
    </div>
  );
}
