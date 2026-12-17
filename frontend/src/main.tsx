import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import RequestIndicator from './components/common/RequestIndicator'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <RequestIndicator />
  </StrictMode>,
)
