import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  experimental: {
    // Cliente reutiliza segmentos dinámicos al cambiar de pestaña (antes: 0 = siempre refetch).
    staleTimes: {
      dynamic: 60,
      static: 300,
    },
  },
}

export default nextConfig
