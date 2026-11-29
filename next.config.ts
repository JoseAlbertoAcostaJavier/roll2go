import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // El Asistente de Rol lee los artículos de ayuda de content/help en tiempo de ejecución (lib/server/chat/help.ts)
  outputFileTracingIncludes: {
    "/api/chat": ["./content/help/**/*.md", "./content/reglas/**/*.md"],
  },
};

export default nextConfig;
