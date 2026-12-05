import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

// No StrictMode: the scene engine mounts once and owns its own animation loop.
createRoot(document.getElementById('root')!).render(<App />)
