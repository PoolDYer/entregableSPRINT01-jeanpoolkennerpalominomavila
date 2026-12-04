import json
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base_web = os.environ.get("WEB_URL", "http://localhost:5173")
base_publica = os.environ.get("PUBLIC_URL", "http://localhost:3200")
prestador_id = os.environ["PRESTADOR_ID"]
clave = os.environ["ADMIN_PASSWORD"]

with sync_playwright() as playwright:
    navegador = playwright.chromium.launch(channel="chrome", headless=True)
    movil = navegador.new_page(viewport={"width": 390, "height": 844}, java_script_enabled=False)
    respuesta = movil.goto(base_publica + "/qr/" + prestador_id, wait_until="networkidle")
    assert respuesta.ok and "Local nominal reservado" in respuesta.text()
    expect(movil.get_by_text("Formalidad vigente", exact=True)).to_be_visible()
    assert movil.evaluate("document.documentElement.scrollWidth <= innerWidth")
    movil.goto(base_publica + "/qr/00000000-0000-4000-8000-000000000000", wait_until="networkidle")
    expect(movil.get_by_text("Este código no acredita formalidad vigente.")).to_be_visible()

    consola = navegador.new_page()
    consola.goto(base_web, wait_until="networkidle")
    ingreso = consola.get_by_role("heading", name="Ingresar", exact=True).locator("..")
    ingreso.get_by_label("Correo").fill("admin@sifitur.test")
    ingreso.get_by_label("Contraseña").fill(clave)
    ingreso.get_by_role("button", name="Iniciar sesión").click()
    expect(consola.get_by_role("heading", name="Usuarios", exact=True)).to_be_visible()
    consola.get_by_role("button", name="Listar usuarios").click()
    expect(consola.get_by_text("admin@sifitur.test", exact=True)).to_be_visible()
    consola.get_by_role("navigation", name="Secciones").get_by_role("button", name="Auditoría", exact=True).click()
    consola.get_by_role("button", name="Consultar bitácora").click()
    expect(consola.get_by_role("region", name="Resultado")).to_be_visible()
    navegador.close()

resultado = {"estado": "aprobado", "escenarios": ["QR móvil SSR con JavaScript desactivado", "QR inexistente sin sello", "Consola autenticada y lectura de auditoría"]}
print(json.dumps(resultado, ensure_ascii=False))
if os.getenv("GUARDAR_EVIDENCIA") == "1":
    Path("evidencias/sprint02/navegador.json").write_text(json.dumps(resultado, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
