import { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Kept out of the main page so that visitors never download the editor.
const FrameworkEditor = lazy(() => import('./admin/FrameworkEditor.tsx'));
const isAdmin = new URLSearchParams(window.location.search).get('admin') === '1';

createRoot(document.getElementById('root')!).render(
  isAdmin ? (
    <Suspense fallback={null}>
      <FrameworkEditor />
    </Suspense>
  ) : (
    <App />
  ),
);
