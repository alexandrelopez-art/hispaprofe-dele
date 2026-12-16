import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { abrirSesionDeSubida } from "@/lib/ficheros/drive";
// Misma alumna que la lección del Louvre: mismo código de clase.
import { HUELLA } from "@/lib/lecciones/louvre";
import { direccionDelSitio } from "@/lib/puerta/sitio";

const MAX_BYTES = 30 * 1024 * 1024;

// El nombre del fichero en Drive lo pone esta lista, nunca el navegador.
const PIEZAS = {
  antes: "0 frase inicial",
  subj: "subjuntivo si fueras directora",
  s1: "situacion 1 cola de dos horas",
  s2: "situacion 2 sala de la Mona Lisa",
  s3: "situacion 3 prohibido hacer fotos",
  s4: "situacion 4 selfi en los Uffizi",
  s5: "situacion 5 aforo completo",
  s6: "situacion 6 una hora en el Louvre",
  s7: "situacion 7 Capilla Sixtina",
  s8: "situacion 8 museos gratis",
  s9: "situacion 9 nino que toca",
  despues: "9 frase final",
} as const;

const cuerpo = z.object({
  codigo: z.string().max(100),
  pieza: z.enum(Object.keys(PIEZAS) as [keyof typeof PIEZAS, ...(keyof typeof PIEZAS)[]]),
  tipoMime: z.string().max(100),
  bytes: z.number().int().positive().max(MAX_BYTES),
});

function codigoValido(codigo: string): boolean {
  return timingSafeEqual(createHash("sha256").update(codigo).digest(), Buffer.from(HUELLA, "hex"));
}

/** Abre una subida directa a la carpeta privada de grabaciones, en Drive. */
export async function POST(request: NextRequest) {
  const datos = cuerpo.safeParse(await request.json().catch(() => null));
  if (!datos.success) {
    return NextResponse.json({ error: "La entrega no es válida." }, { status: 400 });
  }
  const { codigo, pieza } = datos.data;
  if (!codigoValido(codigo)) {
    return NextResponse.json({ error: "Este enlace no permite entregar." }, { status: 403 });
  }

  const tipoMime = datos.data.tipoMime.split(";")[0].trim();
  if (!/^audio\/(webm|mp4|ogg|mpeg)$/.test(tipoMime)) {
    return NextResponse.json({ error: "Ese tipo de fichero no se admite." }, { status: 400 });
  }

  const extension = { "audio/mp4": "m4a", "audio/ogg": "ogg", "audio/mpeg": "mp3" }[tipoMime] ?? "webm";
  const momento = new Date().toISOString().slice(0, 19).replace("T", " ").replaceAll(":", "-");
  try {
    const url = await abrirSesionDeSubida({
      nombre: `Clase museos ${momento} - ${PIEZAS[pieza]}.${extension}`,
      tipoMime,
      origen: direccionDelSitio(request.headers),
    });
    return NextResponse.json({ url });
  } catch (error) {
    // El detalle puede llevar un trozo de la credencial: se queda en el registro del servidor.
    console.error("No se pudo abrir la entrega de la clase de los museos", error);
    return NextResponse.json({ error: "No se pudo enviar. Descarga el audio y mándaselo a tu profesor." }, { status: 502 });
  }
}
