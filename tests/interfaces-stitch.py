import json
import os
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright

api = os.environ.get("API_URL", "http://127.0.0.1:3400") + "/api/v1"
web = os.environ.get("WEB_URL", "http://localhost:5173")
publico = os.environ.get("PUBLIC_URL", "http://localhost:3200")
for url in (api, web, publico):
    assert urlsplit(url).hostname in ("localhost", "127.0.0.1"), "Usa una instancia local de laboratorio"
clave = os.environ["ADMIN_PASSWORD"]
sufijo = uuid4().hex[:9]
imagen = {
    "name": "visita.png", "mimeType": "image/png",
    "buffer": bytes.fromhex("89504e470d0a1a0a0000000d4948445200000001000000010804000000b51c0c020000000b4944415478da6364f80f00010501012718e3660000000049454e44ae426082"),
}
carpeta_capturas = os.environ.get("CAPTURAS_STITCH")


def capturar(pagina, nombre_archivo):
    if carpeta_capturas:
        carpeta = Path(carpeta_capturas)
        carpeta.mkdir(parents=True, exist_ok=True)
        pagina.screenshot(path=carpeta / (nombre_archivo + ".png"), full_page=True)


def http(ruta, datos=None, token=None, metodo=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    with urlopen(Request(api + ruta, data=json.dumps(datos).encode() if datos is not None else None,
                         headers=headers, method=metodo), timeout=10) as respuesta:
        return json.load(respuesta)


def iniciar(pagina, email):
    pagina.goto(web)
    formulario = pagina.get_by_role("heading", name="Ingresar").locator("..")
    formulario.get_by_label("Correo").fill(email)
    formulario.get_by_label("Contraseña").fill(clave)
    formulario.get_by_role("button", name="Iniciar sesión").click()


def sin_desborde(pagina):
    assert pagina.evaluate("document.documentElement.scrollWidth <= innerWidth")


admin = http("/auth/login", {"email": "admin@sifitur.test", "clave": clave})["acceso"]
emails = {rol: f"stitch-{rol.lower()}-{sufijo}@sifitur.test" for rol in ("COORDINADOR", "INSPECTOR", "PRESTADOR")}
for rol in ("COORDINADOR", "INSPECTOR"):
    http("/usuarios", {"nombre": f"{rol} {sufijo}", "email": emails[rol], "clave": clave, "rol": rol}, admin)
coordinador = http("/auth/login", {"email": emails["COORDINADOR"], "clave": clave})["acceso"]
ruc = str(20_000_000_000 + int(sufijo, 16) % 999_999_999)
nombre = f"Hospedaje Stitch {sufijo}"
local = http("/prestadores", {"ruc": ruc, "razon": "Laboratorio visual " + sufijo, "nombre": nombre,
    "correo": emails["PRESTADOR"], "categoria": "Hospedaje", "direccion": "Centro histórico",
    "distrito": "Ayacucho", "latitud": -13.16, "longitud": -74.22}, coordinador)
for tipo in ("LICENCIA", "ITSE", "REGISTRO"):
    http(f"/prestadores/{local['id']}/documentos", {"tipo": tipo, "numero": "VISUAL", "vence": "2030-06-20"}, coordinador)
http(f"/prestadores/{local['id']}/formalidad", {"formal": True}, coordinador)
http("/usuarios", {"nombre": "Prestador " + sufijo, "email": emails["PRESTADOR"], "clave": clave,
                    "rol": "PRESTADOR", "prestador_id": local["id"]}, admin)

with sync_playwright() as playwright:
    navegador = playwright.chromium.launch(channel="chrome", headless=True)
    movil = navegador.new_page(viewport={"width": 390, "height": 844}, java_script_enabled=False)
    movil.goto(publico)
    expect(movil.get_by_role("heading", level=1)).to_contain_text("Consulta prestadores")
    sin_desborde(movil)
    capturar(movil, "01-inicio-ciudadano")
    movil.keyboard.press("Tab")
    expect(movil.get_by_role("link", name="Ir al contenido")).to_be_focused()
    movil.get_by_label("Buscar prestador").fill(ruc)
    movil.get_by_label("Tipo de servicio").select_option("Hospedaje")
    movil.get_by_label("Distrito").fill("Ayacucho")
    movil.get_by_role("button", name="Consultar", exact=True).click()
    expect(movil.get_by_role("heading", name=nombre)).to_be_visible()
    sin_desborde(movil)
    capturar(movil, "02-directorio-publico")
    assert ruc not in movil.locator("article").inner_text()
    movil.get_by_role("link", name="Ver ficha pública").click()
    expect(movil.get_by_text("Formalidad vigente", exact=True)).to_be_visible()
    sin_desborde(movil)
    capturar(movil, "03-verificacion-qr")
    movil.goto(publico + "/directorio?distrito=sin-coincidencias")
    expect(movil.get_by_text("No se encontraron coincidencias")).to_be_visible()

    escritorio = navegador.new_page(viewport={"width": 1440, "height": 900}, timezone_id="America/Lima")
    iniciar(escritorio, emails["COORDINADOR"])
    expect(escritorio.get_by_role("heading", name="Coordinación Operativa de Fiscalización")).to_be_visible()
    sin_desborde(escritorio)
    escritorio.get_by_role("button", name="Nuevo operativo").click()
    nombre_operativo = "Operativo Stitch " + sufijo
    escritorio.get_by_label("Nombre", exact=True).fill(nombre_operativo)
    ahora = datetime.now(timezone(timedelta(hours=-5))).replace(tzinfo=None)
    escritorio.get_by_label("Inicio", exact=True).fill((ahora - timedelta(hours=1)).isoformat(timespec="minutes"))
    escritorio.get_by_label("Fin", exact=True).fill((ahora + timedelta(hours=2)).isoformat(timespec="minutes"))
    escritorio.get_by_label("Vértices del sector").fill("-74.23,-13.15\n-74.22,-13.15\n-74.22,-13.17")
    escritorio.get_by_role("button", name="Programar operativo", exact=True).click()
    expect(escritorio.get_by_role("heading", name="Asignar o actualizar ruta")).to_be_visible()
    escritorio.get_by_label("Inspector", exact=True).select_option(label="INSPECTOR " + sufijo)
    escritorio.get_by_label("Buscar visitas").fill(nombre)
    escritorio.get_by_role("checkbox", name=nombre).check()
    escritorio.get_by_role("button", name="Guardar ruta").click()
    expect(escritorio.get_by_text("Ruta guardada y disponible para el inspector.")).to_be_visible()
    capturar(escritorio, "04-coordinacion-operativa")

    inspector = navegador.new_page(viewport={"width": 390, "height": 844}, timezone_id="America/Lima")
    iniciar(inspector, emails["INSPECTOR"])
    expect(inspector.get_by_text(nombre, exact=True)).to_be_visible()
    sin_desborde(inspector)
    capturar(inspector, "05-rutas-del-inspector")
    inspector.get_by_role("button", name="Iniciar inspección").click()
    expect(inspector.get_by_role("heading", name="Formulario de acta")).to_be_visible()
    inspector.get_by_role("button", name="Continuar", exact=True).click()
    inspector.get_by_label("Observación de la visita").fill("Observación de la prueba de interfaz.")
    inspector.get_by_role("button", name="Continuar", exact=True).click()
    inspector.get_by_label("Fotografía", exact=True).set_input_files(imagen)
    inspector.get_by_label("Firma manuscrita digitalizada").set_input_files(imagen)
    inspector.get_by_role("button", name="Cargar evidencias y continuar").click()
    expect(inspector.get_by_role("button", name="Confirmar inspección")).to_be_visible()
    capturar(inspector, "06-revision-de-inspeccion")
    inspector.get_by_role("button", name="Confirmar inspección").click()
    expect(inspector.get_by_text("Inspección confirmada.")).to_be_visible(timeout=10000)
    operacion = inspector.locator("code").inner_text()
    for _ in range(30):
        if http("/inspecciones/" + operacion, token=coordinador)["estado"] == "EMITIDA":
            break
        time.sleep(0.5)
    else:
        raise AssertionError("El trabajador no emitió el acta")
    http("/inspecciones/" + operacion + "/plazo",
         {"plazo": (datetime.now(timezone.utc) + timedelta(days=1)).isoformat().replace("+00:00", "Z")}, coordinador)

    prestador = navegador.new_page(viewport={"width": 390, "height": 844})
    iniciar(prestador, emails["PRESTADOR"])
    expect(prestador.get_by_role("heading", name="Mi expediente de fiscalización")).to_be_visible()
    sin_desborde(prestador)
    prestador.get_by_role("button", name="Presentar descargo").click()
    prestador.get_by_label("Descargo", exact=True).fill("Descargo de prueba desde el expediente.")
    prestador.get_by_label("Archivos de prueba").set_input_files(imagen)
    prestador.get_by_role("button", name="Enviar descargo").click()
    expect(prestador.get_by_text("Descargo de prueba desde el expediente.")).to_be_visible(timeout=10000)
    capturar(prestador, "07-expediente-del-prestador")

    gestion = navegador.new_page(viewport={"width": 1440, "height": 900})
    iniciar(gestion, "admin@sifitur.test")
    gestion.get_by_role("button", name="Crear usuario").click()
    alta = gestion.get_by_role("heading", name="Crear usuario").locator("..")
    cuenta = "Cuenta de interfaz " + sufijo
    alta.get_by_label("Nombre").fill(cuenta)
    alta.get_by_label("Correo").fill(f"stitch-gestion-{sufijo}@sifitur.test")
    alta.get_by_label("Contraseña").fill(clave)
    alta.get_by_role("button", name="Guardar usuario").click()
    gestion.get_by_role("button", name=f"Editar a {cuenta}").click()
    gestion.get_by_role("heading", name="Modificar cuenta").locator("..").get_by_label("Estado").select_option("false")
    gestion.get_by_role("button", name="Guardar cambios").click()
    expect(gestion.get_by_role("row").filter(has_text=cuenta)).to_contain_text("Inactivo")
    gestion.get_by_role("button", name="Auditoría", exact=True).click()
    gestion.get_by_role("button", name="Consultar bitácora").click()
    id_cuenta = next(u["id"] for u in http("/usuarios", token=admin) if u["nombre"] == cuenta)
    gestion.get_by_label("Filtrar eventos").fill(id_cuenta)
    expect(gestion.get_by_text("USUARIO_ACTUALIZADO", exact=True)).to_be_visible()
    expect(gestion.get_by_text("USUARIO_CREADO", exact=True)).to_be_visible()
    sin_desborde(gestion)
    capturar(gestion, "08-administracion-y-auditoria")
    navegador.close()

print("Ocho pantallas verificadas por navegador contra la API local.")
