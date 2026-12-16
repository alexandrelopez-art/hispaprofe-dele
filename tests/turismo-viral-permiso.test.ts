import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { abrirSesionDeSubida } = vi.hoisted(() => ({ abrirSesionDeSubida: vi.fn() }));
vi.mock("@/lib/ficheros/drive", () => ({ abrirSesionDeSubida }));
vi.mock("@/lib/lecciones/louvre", () => ({
  HUELLA: createHash("sha256").update("codigo-de-prueba").digest("hex"),
}));

import { POST } from "@/app/actividades/turismo-viral/permiso/route";

const VALIDO = { codigo: "codigo-de-prueba", pieza: "s1", tipoMime: "audio/webm;codecs=opus", bytes: 1000 };
const pedir = (cambios: object = {}) =>
  POST(
    new NextRequest("http://x/actividades/turismo-viral/permiso", {
      method: "POST",
      body: JSON.stringify({ ...VALIDO, ...cambios }),
    }),
  );

beforeEach(() => {
  vi.resetAllMocks();
  abrirSesionDeSubida.mockResolvedValue("https://drive/sesion");
});

describe("entrega de la clase de turismo viral", () => {
  it("con el código de la clase devuelve solo la dirección de subida", async () => {
    const r = await pedir();
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ url: "https://drive/sesion" });
    expect(abrirSesionDeSubida).toHaveBeenCalledWith(
      expect.objectContaining({
        tipoMime: "audio/webm",
        nombre: expect.stringMatching(/^Clase turismo viral .* - situacion 1 mirador cerrado\.webm$/),
      }),
    );
  });

  // La página y la ruta llevan cada una su lista: si se separan, un audio no se puede entregar.
  it("admite todas las grabaciones que hay en la página", async () => {
    const pagina = readFileSync("public/actividades/turismo-viral.html", "utf8");
    const frases = [...pagina.matchAll(/data-rec="(\w+)"/g)].map((m) => m[1]);
    const situaciones = [...pagina.matchAll(/^\s*(?:const S=\{)?(s\d):\[/gm)].map((m) => m[1]);
    expect(frases).toEqual(["antes", "despues"]);
    expect(situaciones).toHaveLength(9);
    for (const pieza of [...frases, ...situaciones]) expect((await pedir({ pieza })).status, pieza).toBe(200);
  });

  it.each([
    ["código equivocado", { codigo: "otro" }, 403],
    ["pieza desconocida", { pieza: "../otra" }, 400],
    ["vídeo", { tipoMime: "video/mp4" }, 400],
    ["texto", { tipoMime: "text/plain" }, 400],
    ["demasiado grande", { bytes: 31 * 1024 * 1024 }, 400],
  ])("rechaza: %s", async (_, cambios, estado) => {
    expect((await pedir(cambios)).status).toBe(estado);
    expect(abrirSesionDeSubida).not.toHaveBeenCalled();
  });

  it("no cuenta al navegador el detalle de un fallo de Drive", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    abrirSesionDeSubida.mockRejectedValue(new Error("trozo-de-credencial"));
    const r = await pedir();
    expect(r.status).toBe(502);
    expect(JSON.stringify(await r.json())).not.toContain("trozo-de-credencial");
  });
});
