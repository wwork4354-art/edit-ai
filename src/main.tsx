import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if ('serviceWorker' in navigator) {
  const registerClipCutSW = () => {
    navigator.serviceWorker
      .register('/sw.js', {scope: '/'})
      .catch((err) => {
        console.warn('Service worker registration failed:', err);
      });
  };

  if (document.readyState === 'complete') {
    registerClipCutSW();
  } else {
    window.addEventListener('load', registerClipCutSW, {once: true});
  }
}

createRoot(document.getElementById('root')!).render(<App />);
