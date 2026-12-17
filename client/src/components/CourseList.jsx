import { Link } from 'react-router';

export default function CourseList({ courses, busyId, onDelete }) {
  if (courses.length === 0) {
    return <p className="empty">No courses yet. Add one below.</p>;
  }
  return (
    <ul className="course-list">
      {courses.map((course) => (
        <li key={course.id}>
          <Link to={`/courses/${course.id}`}>
            <strong>{course.code}</strong> {course.name}
          </Link>
          <button
            type="button"
            className="danger small"
            disabled={busyId === course.id}
            onClick={() => onDelete(course)}
          >
            Delete
          </button>
        </li>
      ))}
    </ul>
  );
}
