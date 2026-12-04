import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './config/queryClient'
import { GlobalErrorBoundary } from './components/GlobalErrorBoundary'
// Sistema de diseño: tokens (colores de cada modo), base y componentes compartidos
import './styles/tokens.css'
import './styles/base.css'
import './styles/componentes.css'
import './lib/tema'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GlobalErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </GlobalErrorBoundary>
  </StrictMode>,
)
