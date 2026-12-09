import { Suspense, lazy } from 'react'
import { AdminPage } from './components/AdminPage'
import { AnchorSections } from './components/AnchorSections'
import { BackgroundDecor } from './components/BackgroundDecor'
import { BannerCarousel } from './components/BannerCarousel'
import { FloatingWhatsApp } from './components/FloatingWhatsApp'
import { HeroSection } from './components/HeroSection'
import { Navbar } from './components/Navbar'

const OrcamentoPage = lazy(() =>
  import('./components/orcamento/OrcamentoPage').then((m) => ({ default: m.OrcamentoPage })),
)

export default function App() {
  const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase()

  if (pathname === '/admin') return <AdminPage />
  if (pathname === '/orcamento' || pathname === '/orcamentos' || pathname === '/orcamento.html') {
    if (pathname !== '/orcamento') {
      window.history.replaceState(
        null,
        '',
        `/orcamento${window.location.search}${window.location.hash}`,
      )
    }
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#eef6f9] text-sm font-medium text-[#0284c7]">
            Carregando MSI Orçamentos...
          </div>
        }
      >
        <OrcamentoPage />
      </Suspense>
    )
  }

  return (
    <div className="relative isolate overflow-x-clip bg-white text-navy-950">
      <BackgroundDecor />
      <Navbar />
      <main className="relative z-10">
        <BannerCarousel />
        <HeroSection />
        <AnchorSections />
      </main>
      <FloatingWhatsApp />
    </div>
  )
}
