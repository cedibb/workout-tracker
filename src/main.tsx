import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'

import './index.css'
import { App } from './App'
import { RestTimerProvider } from './hooks/RestTimerProvider'
import { SettingsProvider } from './hooks/SettingsProvider'
import { initPwa } from './lib/pwa'

initPwa()

const container = document.getElementById('root')
if (!container) throw new Error('Root element not found')

createRoot(container).render(
  <StrictMode>
    <HashRouter>
      <SettingsProvider>
        <RestTimerProvider>
          <App />
        </RestTimerProvider>
      </SettingsProvider>
    </HashRouter>
  </StrictMode>,
)
