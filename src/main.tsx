import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import { languageReady } from './ui/i18n'
import './ui/styles.css'

const root = document.getElementById('root')
if (!root) {
  throw new Error('Missing root element')
}

void languageReady.then(() => {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
