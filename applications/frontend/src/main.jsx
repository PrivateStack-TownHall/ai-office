import {StrictMode} from 'react'
import {createRoot} from 'react-dom/client'
import './styles/tokens.css'
import './styles/office.css'
import './styles/panel.css'
import './styles/layout.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
)
