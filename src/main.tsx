import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { FirebaseErrorBoundary, FirebaseProvider } from './contexts/FirebaseContext';
import { AppearanceProvider } from './contexts/AppearanceProvider';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <FirebaseErrorBoundary>
    <FirebaseProvider>
      <AppearanceProvider>
        <App />
      </AppearanceProvider>
    </FirebaseProvider>
  </FirebaseErrorBoundary>
);
