import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import RequestIndicator from './components/common/RequestIndicator'
import DatePicker from './components/common/DatePicker'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <RequestIndicator />
    <DatePicker />
  </StrictMode>,
)
