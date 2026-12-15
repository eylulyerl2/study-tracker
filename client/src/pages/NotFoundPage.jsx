import { Link } from 'react-router';

function NotFoundPage() {
  return (
    <section>
      <h2>Page not found</h2>
      <p>
        <Link to="/">Back to the tasks</Link>
      </p>
    </section>
  );
}

export default NotFoundPage;