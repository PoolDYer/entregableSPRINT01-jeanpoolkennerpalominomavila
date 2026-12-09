import json
import os
import re
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright

origen_api = os.environ.get("API_URL", "http://127.0.0.1:3400")
api = origen_api + "/api/v1"
web = os.environ.get("WEB_URL", "http://localhost:5173")
publico = os.environ.get("PUBLIC_URL", "http://localhost:3200")
dominio_evaluacion = os.environ.get("SIFITUR_EVAL_DOMAIN")
if dominio_evaluacion:
    assert re.fullmatch(r"evaluacion\.[a-z0-9][a-z0-9.-]*\.[a-z]{2,}", dominio_evaluacion)
    consola_del_dominio = f"https://consola.{dominio_evaluacion}"
    consola_pages = os.environ.get("SIFITUR_EVAL_WEB_URL")
    assert (origen_api, publico) == (
        f"https://api.{dominio_evaluacion}", f"https://portal.{dominio_evaluacion}"
    ), "Usa la API y el portal HTTPS del entorno AWS de evaluación"
    assert web == consola_del_dominio or (
        bool(consola_pages) and web == consola_pages and re.fullmatch(r"https://[a-z0-9-]+\.pages\.dev", web)
    ), "Usa la consola HTTPS del entorno de evaluación"
else:
    for url in (origen_api, web, publico):
        assert urlsplit(url).hostname in ("localhost", "127.0.0.1"), "Usa una instancia local de laboratorio"
clave = os.environ["ADMIN_PASSWORD"]
sufijo = uuid4().hex[:9]
imagen = {
    "name": "visita.png",
    "mimeType": "image/png",
    "buffer": bytes.fromhex(
        "89504e470d0a1a0a0000000d4948445200000001000000010804000000b51c0c020000000b4944415478da6364f80f00010501012718e3660000000049454e44ae426082"
    ),
}
carpeta_capturas = os.environ.get("CAPTURAS_STITCH", "evidencias/sprint03/playwright")


def capturar(pagina, nombre_archivo):
    if carpeta_capturas:
        carpeta = Path(carpeta_capturas)
        carpeta.mkdir(parents=True, exist_ok=True)
        pagina.screenshot(path=carpeta / (nombre_archivo + ".png"), full_page=True)


def http(ruta, datos=None, token=None, metodo=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    with urlopen(
        Request(
            api + ruta,
            data=json.dumps(datos).encode() if datos is not None else None,
            headers=headers,
            method=metodo,
        ),
        timeout=10,
    ) as respuesta:
        return json.load(respuesta)


def iniciar(pagina, email, perfil="Personal DIRCETUR"):
    pagina.goto(web)
    expect(pagina.get_by_role("heading", name="Iniciar sesión en SIFITUR")).to_be_visible()
    pagina.get_by_role("button", name=perfil).click()
    formulario = pagina.get_by_role("heading", name="Ingresar").locator("..")
    formulario.get_by_label("Correo").fill(email)
    formulario.get_by_label("Contraseña").fill(clave)
    formulario.get_by_role("button", name="Iniciar sesión").click()


def sin_desborde(pagina):
    info = pagina.evaluate(
        """() => {
            const w = innerWidth;
            const sw = document.documentElement.scrollWidth;
            if (sw <= w) return { ok: true, sw, w };
            const culprits = [...document.querySelectorAll('*')]
                .filter(el => el.getBoundingClientRect().right > w + 1)
                .slice(0, 5)
                .map(el => ({ tag: el.tagName, cls: el.className, right: el.getBoundingClientRect().right }));
            return { ok: false, sw, w, url: location.pathname, culprits };
        }"""
    )
    assert info["ok"], f"Desborde horizontal detectado: {info}"


admin = http("/auth/login", {"email": "admin@sifitur.test", "clave": clave})["acceso"]
emails = {rol: f"e2e-{rol.lower()}-{sufijo}@sifitur.test" for rol in ("COORDINADOR", "INSPECTOR", "PRESTADOR")}
for rol in ("COORDINADOR", "INSPECTOR"):
    http("/usuarios", {"nombre": f"{rol} {sufijo}", "email": emails[rol], "clave": clave, "rol": rol}, admin)
coordinador = http("/auth/login", {"email": emails["COORDINADOR"], "clave": clave})["acceso"]
ruc = str(20_000_000_000 + int(sufijo, 16) % 999_999_999)
nombre = f"Hospedaje E2E {sufijo}"
local = http(
    "/prestadores",
    {
        "ruc": ruc,
        "razon": "Laboratorio E2E " + sufijo,
        "nombre": nombre,
        "correo": emails["PRESTADOR"],
        "categoria": "Hospedaje",
        "direccion": "Centro histórico",
        "distrito": "Ayacucho",
        "latitud": -13.16,
        "longitud": -74.22,
    },
    coordinador,
)
for tipo in ("LICENCIA", "ITSE", "REGISTRO"):
    http(f"/prestadores/{local['id']}/documentos", {"tipo": tipo, "numero": "E2E-01", "vence": "2030-06-20"}, coordinador)
http(f"/prestadores/{local['id']}/formalidad", {"formal": True}, coordinador)
http(
    "/usuarios",
    {
        "nombre": "Prestador " + sufijo,
        "email": emails["PRESTADOR"],
        "clave": clave,
        "rol": "PRESTADOR",
        "prestador_id": local["id"],
    },
    admin,
)

with sync_playwright() as playwright:
    if dominio_evaluacion:
        navegador = playwright.chromium.launch(headless=True)
    else:
        try:
            navegador = playwright.chromium.launch(channel="chrome", headless=True)
        except Exception:
            navegador = playwright.chromium.launch(channel="msedge", headless=True)

    # 1-3. Portal ciudadano SSR sin JavaScript (Inicio, Directorio, QR vigente e inválido)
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
    assert ruc not in movil.locator("article").first.inner_text()
    movil.get_by_role("link", name="Ver ficha pública").click()
    expect(movil.get_by_text("Formalidad vigente", exact=True)).to_be_visible()
    expect(movil.get_by_text("Código QR Auténtico")).to_be_visible()
    sin_desborde(movil)
    capturar(movil, "03-verificacion-qr")
    movil.goto(publico + "/directorio?distrito=sin-coincidencias")
    expect(movil.get_by_text("No se encontraron coincidencias")).to_be_visible()
    movil.goto(publico + "/qr/inexistente-" + sufijo)
    expect(movil.get_by_text("Este código no acredita formalidad vigente.")).to_be_visible()

    # 4-6. Consola Coordinador (Operativos y Rutas + Credenciales QR)
    escritorio = navegador.new_page(viewport={"width": 1440, "height": 900}, timezone_id="America/Lima")
    iniciar(escritorio, emails["COORDINADOR"], "Personal DIRCETUR")
    expect(escritorio.get_by_role("heading", name="Coordinación Operativa de Fiscalización")).to_be_visible()
    sin_desborde(escritorio)
    escritorio.get_by_role("button", name="Nuevo operativo").click()
    nombre_operativo = "Operativo E2E " + sufijo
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

    escritorio.get_by_role("button", name="Credenciales y QR").click()
    expect(escritorio.get_by_role("heading", name="Emisión de Credenciales y Códigos QR")).to_be_visible()
    expect(escritorio.locator('img[src^="data:image/png;base64,"]').first).to_be_visible()
    sin_desborde(escritorio)
    capturar(escritorio, "05-credenciales-qr")

    # 7-9. Shell móvil Inspector (Mis Rutas Lista/Mapa + Inspección 4 pasos + Actas + POLTUR)
    inspector = navegador.new_page(viewport={"width": 390, "height": 844}, timezone_id="America/Lima")
    iniciar(inspector, emails["INSPECTOR"], "Personal DIRCETUR")
    # El nombre también aparece dentro del <title> accesible del mapa; limitarlo
    # al elemento de lista evita una ambigüedad de strict mode en Playwright.
    expect(inspector.get_by_role("listitem").get_by_text(nombre, exact=True)).to_be_visible()
    sin_desborde(inspector)
    inspector.get_by_role("button", name="Mapa GPS").click()
    expect(inspector.get_by_role("img", name="Esquema geográfico de las coordenadas asignadas").first).to_be_visible()
    inspector.get_by_role("button", name="Lista Visitas").click()
    capturar(inspector, "06-rutas-del-inspector")

    inspector.get_by_role("button", name="Iniciar inspección").first.click()
    expect(inspector.get_by_role("heading", name="Formulario de acta")).to_be_visible()
    inspector.get_by_role("button", name="Continuar", exact=True).click()
    obs_texto = "Observación E2E " + sufijo
    inspector.get_by_label("Observación de la visita").fill(obs_texto)
    inspector.get_by_role("button", name="Continuar", exact=True).click()
    inspector.get_by_label("Fotografía", exact=True).set_input_files(imagen)
    inspector.get_by_label("Firma manuscrita digitalizada").set_input_files(imagen)
    inspector.get_by_role("button", name="Cargar evidencias y continuar").click()
    expect(inspector.get_by_role("button", name="Confirmar inspección")).to_be_visible()
    capturar(inspector, "07-revision-de-inspeccion")
    inspector.get_by_role("button", name="Confirmar inspección").click()
    expect(inspector.get_by_text("Estado recibido: RECIBIDA")).to_be_visible(timeout=10000)
    operacion = inspector.locator("code").inner_text()

    inspector.get_by_role("button", name="Actas", exact=True).click()
    expect(inspector.get_by_role("heading", name="Actas Firmadas Digitalmente")).to_be_visible()
    sin_desborde(inspector)
    capturar(inspector, "08-historial-actas")

    inspector.get_by_role("button", name="POLTUR", exact=True).click()
    expect(inspector.get_by_role("heading", name="Asistencia Policial en Operativo")).to_be_visible()
    inspector.get_by_role("button", name="Solicitar Apoyo POLTUR Inmediato").click()
    expect(inspector.get_by_role("status")).to_contain_text("(066) 31-2480")
    sin_desborde(inspector)
    capturar(inspector, "09-soporte-poltur")

    for _ in range(30):
        if http("/inspecciones/" + operacion, token=coordinador)["estado"] == "EMITIDA":
            break
        time.sleep(0.5)
    else:
        raise AssertionError("El trabajador no emitió el acta")

    # 10. Coordinador fija plazo desde Expedientes y Sanciones
    escritorio.get_by_role("button", name="Expedientes y Sanciones").click()
    expect(escritorio.get_by_role("heading", name="Expedientes y Sanciones Administrativas")).to_be_visible()
    fila_op = escritorio.locator("tr").filter(has_text=operacion[:8])
    expect(fila_op).to_be_visible()
    fila_op.get_by_role("button", name="Seleccionar").click()
    plazo_dt = (ahora + timedelta(days=1)).isoformat(timespec="minutes")
    escritorio.get_by_label("Fijar plazo de subsanación").fill(plazo_dt)
    escritorio.get_by_role("button", name="Fijar plazo", exact=True).click()
    expect(escritorio.get_by_text("Plazo administrativo fijado.")).to_be_visible()
    sin_desborde(escritorio)
    capturar(escritorio, "10-expedientes-sanciones")

    # 11. Prestador presenta descargo en Mi Expediente
    prestador = navegador.new_page(viewport={"width": 390, "height": 844})
    iniciar(prestador, emails["PRESTADOR"], "Prestador Turístico")
    expect(prestador.get_by_role("heading", name="Mi expediente de fiscalización")).to_be_visible()
    sin_desborde(prestador)
    prestador.get_by_role("button", name="Presentar descargo").click()
    texto_descargo = "Descargo E2E desde el expediente " + sufijo + "."
    prestador.get_by_label("Descargo", exact=True).fill(texto_descargo)
    prestador.get_by_label("Archivos de prueba").set_input_files(imagen)
    prestador.get_by_role("button", name="Enviar descargo").click()
    expect(prestador.get_by_text(texto_descargo)).to_be_visible(timeout=10000)
    capturar(prestador, "11-expediente-del-prestador")

    # 12. Coordinador evalúa subsanación desde Subsanaciones
    escritorio.get_by_role("button", name="Subsanaciones", exact=True).click()
    escritorio.get_by_role("button", name="Actualizar expedientes").click()
    expect(escritorio.get_by_text(texto_descargo)).to_be_visible()
    sub_row = escritorio.locator("li").filter(has_text=texto_descargo)
    sub_id = sub_row.locator("code").inner_text()
    escritorio.get_by_label("ID de descargo").fill(sub_id)
    escritorio.get_by_label("Motivo o sustento").fill("Subsanación verificada en E2E")
    escritorio.get_by_role("button", name="Evaluar descargo").click()
    expect(escritorio.get_by_text("Evaluación registrada.")).to_be_visible()
    capturar(escritorio, "12-evaluar-subsanacion")

    # 13. Administración TI (Usuarios RBAC + Bitácora de Auditoría)
    gestion = navegador.new_page(viewport={"width": 1440, "height": 900})
    iniciar(gestion, "admin@sifitur.test", "Personal DIRCETUR")
    gestion.get_by_role("button", name="+ Crear usuario").click()
    alta = gestion.get_by_role("heading", name="Registrar funcionario o cuenta").locator("..")
    cuenta = "Cuenta E2E " + sufijo
    alta.get_by_label("Nombre").fill(cuenta)
    alta.get_by_label("Correo").fill(f"e2e-gestion-{sufijo}@sifitur.test")
    alta.get_by_label("Contraseña").fill(clave)
    alta.get_by_role("button", name="Guardar usuario").click()
    gestion.get_by_role("button", name=f"Editar a {cuenta}").click()
    gestion.get_by_role("heading", name="Modificar cuenta").locator("..").get_by_label("Estado").select_option("false")
    gestion.get_by_role("button", name="Guardar cambios").click()
    expect(gestion.get_by_role("row").filter(has_text=cuenta)).to_contain_text("Inactivo")
    gestion.get_by_role("button", name="Bitácora de Auditoría").click()
    gestion.get_by_role("button", name="Consultar bitácora").click()
    id_cuenta = next(u["id"] for u in http("/usuarios", token=admin) if u["nombre"] == cuenta)
    gestion.get_by_label("Filtrar eventos").fill(id_cuenta)
    expect(gestion.get_by_text("USUARIO_ACTUALIZADO", exact=True)).to_be_visible()
    expect(gestion.get_by_text("USUARIO_CREADO", exact=True)).to_be_visible()
    sin_desborde(gestion)
    capturar(gestion, "13-administracion-y-auditoria")

    # 14. Indicadores institucionales: consultar y visualizar las métricas
    gestion.get_by_role("button", name="Indicadores", exact=True).click()
    expect(gestion.get_by_role("heading", name="Indicadores y Cobertura de Fiscalización")).to_be_visible()
    gestion.get_by_role("button", name="Consultar", exact=True).click()
    resultado = gestion.locator('section[aria-label="Resultado"]')
    expect(resultado).to_be_visible()
    capturar(gestion, "14-indicadores-metricas")
    tarjetas = resultado.locator(".metricas article")
    expect(tarjetas).to_have_count(4)
    textos_metricas = [tarjetas.nth(indice).inner_text().strip() for indice in range(4)]
    for etiqueta in ("Establecimientos", "Cobertura", "Informales", "Fecha de corte"):
        assert any(etiqueta in texto for texto in textos_metricas), f"No se mostró la métrica: {etiqueta}"
    valores_metricas = [tarjetas.nth(indice).locator("strong").inner_text().strip() for indice in range(4)]
    assert all(valores_metricas), f"Hay tarjetas de métricas sin valor: {valores_metricas}"
    sin_desborde(gestion)
    navegador.close()

print("Catorce vistas verificadas de extremo a extremo en Chromium contra la API y el trabajador; métricas institucionales visibles.")
