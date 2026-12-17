import { useCallback, useEffect, useState } from 'react';
import { listTasks } from '../api/tasks.js';

const EMPTY = { items: [], page: 1, limit: 10, total: 0 };

// Loads one page of tasks for the given filters and reloads when they change.
export default function useTasks({ status, course, page, limit }) {
  const [data, setData] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let ignore = false; // a slower, older request must not overwrite a newer one
    setLoading(true);
    setError(null);
    listTasks({ status, course, page, limit })
      .then((result) => {
        if (!ignore) setData(result);
      })
      .catch((err) => {
        if (!ignore) setError(err);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [status, course, page, limit, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  // Replace one task in the current page without mutating the old state.
  const replaceTask = useCallback((updated) => {
    setData((prev) => ({
      ...prev,
      items: prev.items.map((task) => (task.id === updated.id ? updated : task)),
    }));
  }, []);

  return { data, loading, error, reload, replaceTask };
}
