import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { abrirSesionDeSubida } from "@/lib/ficheros/drive";
import { HUELLA } from "@/lib/lecciones/louvre";
import { direccionDelSitio } from "@/lib/puerta/sitio";

const MAX_BYTES = 30 * 1024 * 1024;

// El nombre del fichero en Drive lo pone esta lista, nunca el navegador.
const PIEZAS = {
  antes: "1 frase inicial",
  resumen: "2 resumen de la noticia",
  marcia: "3 respuesta a Marcia",
  debate: "4 debate",
  correo: "5 correo leido",
  despues: "6 frase final",
  trabajo: "7 correo y respuestas",
} as const;

const cuerpo = z.object({
  codigo: z.string().max(100),
  pieza: z.enum(["antes", "resumen", "marcia", "debate", "correo", "despues", "trabajo"]),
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
  const permitido =
    pieza === "trabajo" ? tipoMime === "text/plain" : /^audio\/(webm|mp4|ogg|mpeg)$/.test(tipoMime);
  if (!permitido) {
    return NextResponse.json({ error: "Ese tipo de fichero no se admite." }, { status: 400 });
  }

  const extension = { "text/plain": "txt", "audio/mp4": "m4a", "audio/ogg": "ogg", "audio/mpeg": "mp3" }[tipoMime] ?? "webm";
  const momento = new Date().toISOString().slice(0, 19).replace("T", " ").replaceAll(":", "-");
  try {
    const url = await abrirSesionDeSubida({
      nombre: `Clase Louvre ${momento} - ${PIEZAS[pieza]}.${extension}`,
      tipoMime,
      origen: direccionDelSitio(request.headers),
    });
    return NextResponse.json({ url });
  } catch (error) {
    // Como en api/grabaciones/permiso: el detalle puede llevar un trozo de la
    // credencial, así que se queda en el registro del servidor.
    console.error("No se pudo abrir la entrega de la lección del Louvre", error);
    return NextResponse.json({ error: "No se pudo enviar. Descarga el audio y mándaselo a tu profesor." }, { status: 502 });
  }
}
