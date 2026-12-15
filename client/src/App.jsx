import { Link, Route, Routes } from 'react-router';
import TasksPage from './pages/TasksPage.jsx';
import CoursePage from './pages/CoursePage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

function App() {
  return (
    <div className="app">
      <header className="app-header">
        <h1>
          <Link to="/">Study Tracker</Link>
        </h1>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<TasksPage />} />
          <Route path="/courses/:id" element={<CoursePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;