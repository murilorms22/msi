import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { ViteImageOptimizer } from 'vite-plugin-image-optimizer'

/** Em dev e preview, serve orcamento.html para /orcamento e /orcamentos (igual ao Cloudflare Pages). */
function orcamentoRewritePlugin(): Plugin {
  const rewrite = (req: { url?: string }, _res: unknown, next: () => void) => {
    if (req.url && /^\/orcamentos?(\/?(\?.*)?)$/i.test(req.url)) {
      const qsIndex = req.url.indexOf('?')
      const qs = qsIndex >= 0 ? req.url.slice(qsIndex) : ''
      req.url = `/orcamento.html${qs}`
    }
    next()
  }

  return {
    name: 'orcamento-rewrite',
    configureServer(server) {
      server.middlewares.use(rewrite)
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite)
    },
  }
}

export default defineConfig({
  plugins: [
    orcamentoRewritePlugin(),
    react(),
    tailwindcss(),
    ViteImageOptimizer({
      png: {
        quality: 95,
      },
      jpeg: {
        quality: 90,
      },
      jpg: {
        quality: 90,
      },
      webp: {
        lossless: false,
        quality: 90,
      },
      includePublic: true,
      logStats: true,
    }),
  ],
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        orcamento: 'orcamento.html',
      },
    },
  },
})
