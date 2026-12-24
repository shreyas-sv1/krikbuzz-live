import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
// Register the PWA service worker in production
if (
  import.meta.env.PROD &&
  "serviceWorker" in navigator
) {
  navigator.serviceWorker
    .register("/sw.js")
    .then((registration) => {
      console.log(
        "Krikbuzz PWA registered:",
        registration.scope
      );
    })
    .catch((error) => {
      console.error(
        "Service worker registration failed:",
        error
      );
    });
}