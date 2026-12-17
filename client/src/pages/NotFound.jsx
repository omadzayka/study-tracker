import { Link } from 'react-router';

export default function NotFoundPage() {
  return (
    <div className="narrow">
      <h1>Page not found</h1>
      <p>There is nothing at this address.</p>
      <Link to="/">← Back to all tasks</Link>
    </div>
  );
}
