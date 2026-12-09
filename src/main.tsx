import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { initOrcamentoPwa } from './lib/useOrcamentoPwa'
import App from './App.tsx'

if (/^\/orcamentos?(\.html)?\/?$/i.test(window.location.pathname)) {
  initOrcamentoPwa()
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
