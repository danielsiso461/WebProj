import { createRoot } from 'react-dom/client';
import App from './components/App';
import '../styles/student.css';
import '../styles/academic.css';
import '../styles/chat.css';
import '../styles/information.css';
import '../styles/analytics.css';
import '../styles/react.css';
createRoot(document.getElementById('root')).render(<App />);
if (import.meta.env.PROD && 'serviceWorker' in navigator)
    navigator.serviceWorker.register('/offline-worker.js').catch(() => {});
