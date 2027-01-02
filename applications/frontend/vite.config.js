import path from 'node:path'
import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'

const sharedDir = path.resolve(import.meta.dirname, '../shared').replaceAll('\\', '/')

// Expose applications/shared/*.js (IIFE + module.exports for Node.js) as native ESM in Vite.
function sharedEsmPlugin() {
  return {
    name: 'ai-office-shared-esm',
    enforce: 'pre',
    transform(code, id) {
      const normalized = id.replaceAll('\\', '/')
      if (!normalized.startsWith(sharedDir + '/')) return null
      if (normalized.endsWith('/agents.js')) {
        const esm = code.replace(/if\s*\(typeof module\s*!==\s*'undefined'[\s\S]*$/, '')
        return {code: esm + '\nexport default Agents\n', map: null}
      }
      if (normalized.endsWith('/handoff.js')) {
        const esm = code.replace(/if\s*\(typeof module\s*!==\s*'undefined'[\s\S]*$/, '')
        return {code: "import Agents from './agents.js'\n" + esm + '\nexport default Handoff\n', map: null}
      }
      return null
    }
  }
}

export default defineConfig({
  plugins: [sharedEsmPlugin(), react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:42817',
      '/events': 'http://127.0.0.1:42817',
      '/tasks': 'http://127.0.0.1:42817',
      '/telegram': 'http://127.0.0.1:42817',
      '/health': 'http://127.0.0.1:42817'
    },
    fs: {
      allow: [path.resolve(import.meta.dirname, '..')]
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
})
