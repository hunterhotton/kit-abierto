// Pruebas sin red: node --test test/validar.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { validarFila, firmaValida } from "../src/index.js";

const contactos = new Map([["ana", { nombre: "Ana", numero: "5491100000000" }]]);
const fila = (contacto, plantilla, vars) => ["", "", "", contacto, plantilla, vars, "pendiente"];

test("fila válida", () => {
  const r = validarFila(fila("ana", "pedido_listo", "tu web | https://example.com"), contactos);
  assert.equal(r.ok, true);
  assert.deepEqual(r.parametros, ["Ana", "tu web", "https://example.com"]);
});
test("rechaza plantilla no aprobada", () => {
  assert.equal(validarFila(fila("ana", "otra", "x"), contactos).motivo, "plantilla no aprobada");
});
test("rechaza contacto sin aceptación", () => {
  assert.equal(validarFila(fila("beto", "recordatorio", "x | y"), contactos).ok, false);
});
test("rechaza link que no empieza con https", () => {
  assert.equal(validarFila(fila("ana", "pedido_listo", "tu web | http://x.com"), contactos).ok, false);
});
test("rechaza valor fuera de la lista", () => {
  assert.equal(validarFila(fila("ana", "estado_pedido", "web | terminado | ok"), contactos).ok, false);
});
test("firma del webhook", async () => {
  const cuerpo = '{"a":1}', secreto = "s3cr3t";
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const f = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(cuerpo));
  const cab = "sha256=" + [...new Uint8Array(f)].map((b) => b.toString(16).padStart(2, "0")).join("");
  assert.equal(await firmaValida(cuerpo, cab, secreto), true);
  assert.equal(await firmaValida(cuerpo, cab.replace(/.$/, "0"), secreto), cab.endsWith("0") ? true : false);
  assert.equal(await firmaValida(cuerpo, null, secreto), false);
});
