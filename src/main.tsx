import { passwordLink, PasswordSetup } from './components/PasswordSetup';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';
import './diary.css';
import './details.css';
import './glass.css';
import './motion.css';
import './meal.css';
import './fasting.css';
import './weight.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>{passwordLink ? <PasswordSetup /> : <App />}</ErrorBoundary>
  </StrictMode>,
);
