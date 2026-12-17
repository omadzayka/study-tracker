import { useState } from 'react';
import ErrorMessage from './ErrorMessage.jsx';

const EMPTY_FORM = { title: '', course: '', dueDate: '' };

// When `fixedCourseId` is given (course page) the course picker is hidden.
export default function TaskForm({ courses = [], fixedCourseId, onCreate }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const task = { title: form.title, course: fixedCourseId ?? form.course };
    if (form.dueDate) task.dueDate = form.dueDate;
    try {
      await onCreate(task);
      setForm((prev) => ({ ...EMPTY_FORM, course: prev.course }));
    } catch (err) {
      setError(err); // shows the server's message, e.g. "Validation failed"
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit}>
      <h3>New task</h3>
      <label>
        Title
        <input name="title" value={form.title} onChange={handleChange} maxLength={120} required />
      </label>
      {!fixedCourseId && (
        <label>
          Course
          <select name="course" value={form.course} onChange={handleChange} required>
            <option value="">Choose a course…</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Due date (optional)
        <input type="date" name="dueDate" value={form.dueDate} onChange={handleChange} />
      </label>
      <button type="submit" disabled={saving}>
        {saving ? 'Saving…' : 'Add task'}
      </button>
      <ErrorMessage error={error} onDismiss={() => setError(null)} />
    </form>
  );
}
