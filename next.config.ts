import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Las direcciones cambiaron de nombre para coincidir con el menú (carcasa,
  // Entrega A). Las viejas siguen llevando a las nuevas; no permanentes, para
  // que ningún navegador se las quede grabadas si algún día cambian otra vez.
  async redirects() {
    return [
      { source: "/personas", destination: "/estudiantes", permanent: false },
      // LEXICON del TFM (Nebrija): página fija en public/actividades, abierta sin cuenta.
      { source: "/lexicon", destination: "/actividades/lexicon-mestizaje.html", permanent: false },
      { source: "/corregir", destination: "/pendientes", permanent: false },
      { source: "/corregir/:intentoId", destination: "/pendientes/:intentoId", permanent: false },
    ];
  },
  // Actividades fijas de public/actividades servidas sin «.html» en la dirección:
  // reescritura, no redirección, para que la barra muestre la dirección limpia.
  async rewrites() {
    return [
      { source: "/actividades/gustar", destination: "/actividades/gustar.html" },
      { source: "/actividades/louvre", destination: "/actividades/louvre.html" },
      { source: "/actividades/erre", destination: "/actividades/erre.html" },
      { source: "/actividades/turismo-viral", destination: "/actividades/turismo-viral.html" },
    ];
  },
};

export default nextConfig;
