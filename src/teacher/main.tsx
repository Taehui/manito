import '@fontsource/jua';
import '@fontsource/gowun-dodum';
import '../styles/app.css';
import './teacher.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
