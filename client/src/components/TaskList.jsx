import { Link } from 'react-router';

export const STATUSES = ['todo', 'doing', 'done'];

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(undefined, { timeZone: 'UTC' });
}

export default function TaskList({ tasks, showCourse = true, busyId, onStatusChange, onDelete }) {
  if (tasks.length === 0) {
    return <p className="empty">No tasks here yet.</p>;
  }

  return (
    <table className="task-table">
      <thead>
        <tr>
          <th>Title</th>
          {showCourse && <th>Course</th>}
          <th>Due</th>
          <th>Status</th>
          <th aria-label="Actions" />
        </tr>
      </thead>
      <tbody>
        {tasks.map((task) => (
          <tr key={task.id} className={`status-${task.status}`}>
            <td>{task.title}</td>
            {showCourse && (
              <td>
                {task.course ? (
                  <Link to={`/courses/${task.course.id}`} title={task.course.name}>
                    {task.course.code}
                  </Link>
                ) : (
                  '—'
                )}
              </td>
            )}
            <td>{formatDate(task.dueDate)}</td>
            <td>
              <select
                value={task.status}
                disabled={busyId === task.id}
                onChange={(e) => onStatusChange(task, e.target.value)}
                aria-label={`Status of ${task.title}`}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </td>
            <td>
              <button
                type="button"
                className="danger"
                disabled={busyId === task.id}
                onClick={() => onDelete(task)}
              >
                Delete
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
