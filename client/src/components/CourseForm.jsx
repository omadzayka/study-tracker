import { useState } from 'react';
import ErrorMessage from './ErrorMessage.jsx';

const EMPTY_FORM = { name: '', code: '' };

export default function CourseForm({ onCreate }) {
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
    try {
      await onCreate({ name: form.name, code: form.code });
      setForm(EMPTY_FORM);
    } catch (err) {
      setError(err); // e.g. 409 "Duplicate value" from the unique index
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit}>
      <h3>New course</h3>
      <label>
        Name
        <input name="name" value={form.name} onChange={handleChange} maxLength={80} required />
      </label>
      <label>
        Code
        <input
          name="code"
          value={form.code}
          onChange={handleChange}
          placeholder="WEB101"
          required
        />
      </label>
      <button type="submit" disabled={saving}>
        {saving ? 'Saving…' : 'Add course'}
      </button>
      <ErrorMessage error={error} onDismiss={() => setError(null)} />
    </form>
  );
}
