import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // 75 por defecto; 90 para las ilustraciones grandes (portadas del Inicio y pantallas de acceso)
    qualities: [75, 90],
  },
  // El Asistente de Rol lee los artículos de ayuda de content/help en tiempo de ejecución (lib/server/chat/help.ts)
  outputFileTracingIncludes: {
    "/api/chat": ["./content/help/**/*.md", "./content/reglas/**/*.md"],
    // El catálogo de retratos se lee de public/ en el servidor (lib/server/characters/portraitCatalog.ts)
    "/characters/new": ["./public/assets/default-portraits/**/*"],
    "/characters/[id]/edit": ["./public/assets/default-portraits/**/*"],
    "/api/characters": ["./public/assets/default-portraits/**/*"],
    "/api/v1/foundry/portrait": ["./public/assets/default-portraits/**/*"],
    // El manifiesto comprueba que el zip del módulo está construido
    "/foundry/module.json": ["./public/foundry/*"],
    "/api/characters/[id]": ["./public/assets/default-portraits/**/*"],
  },
};

export default nextConfig;
