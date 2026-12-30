import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { loadThemePreference } from './services/storage.ts';

const initialTheme = loadThemePreference();
document.documentElement.classList.toggle('dark', initialTheme === 'dark');

createRoot(document.getElementById('root')!).render(<App />);
