# Investigación técnica — Rediseño SIFITUR Huamanga (Stitch v2)

## 1. Estrategia de estilos y tokens del Sistema de Diseño v2.0.0

- **Decisión**: Implementar el sistema de diseño completo (`SIFITUR Huamanga v2.0.0`) mediante variables CSS nativas y hojas de estilo modulares en `publico/app/estilos.css` y `web/src/estilos.css`, cargando las fuentes `Plus Jakarta Sans`, `Instrument Sans` y `Material Symbols Outlined` desde Google Fonts (igual que en el proyecto Stitch).
- **Justificación**: Evita depender del script runtime de `cdn.tailwindcss.com` en producción, no introduce nuevas dependencias npm que alteren `package-lock.json`, mantiene tiempos mínimos de compilación en Next.js y Vite, y garantiza que `publico/` funcione al 100% con JavaScript desactivado (`java_script_enabled=False`).
- **Alternativas consideradas**: Instalar Tailwind CSS v4 en `web` y `publico` o incrustar el CDN en runtime; se descartaron por innecesarias y porque el CDN falla con JS desactivado en SSR.

## 2. Distribución de las 13 pantallas entre `publico/` y `web/`

- **Decisión**:
  - **`publico/` (Next.js App Router SSR)**: Implementa las 3 pantallas ciudadanas (`Inicio Ciudadano`, `Directorio Público`, `Ficha Pública del Prestador - Verificación QR`) más los modales CSS/HTML sin JS obligatorio (reporte ciudadano mediante `<details>` o formulario progresivo, tarjetas de categoría, datos abiertos y canal POLTUR).
  - **`web/` (React + Vite)**: Implementa las 10 pantallas restantes organizadas por contexto y rol:
    1. Sin sesión: `Acceso Institucional y Portal de Ingreso` (split-screen con selector `Personal DIRCETUR` / `Prestador Turístico`, recuperación de contraseña y restablecimiento por token).
    2. Rol `COORDINADOR`:
       - `rutas` → `Consola del Coordinador - Operativos y Rutas`
       - `actas` / `descargos` → `Expedientes y Sanciones Administrativas - SIFITUR Huamanga` (con vistas integradas de actas, plazos, anulación y evaluación de descargos)
       - `padron` → `Emisión de Credenciales y Códigos QR - SIFITUR Huamanga` (gestión de padrón, documentos, riesgo, antecedentes y emisión/revocación de placa QR)
       - `indicadores` → `Indicadores y Analítica Territorial` alineada al mismo sistema de diseño.
    3. Rol `INSPECTOR`:
       - `rutas` → `Mis Rutas del Inspector - SIFITUR Huamanga` (diseño móvil 390px + responsive desktop, barra superior oscura, tarjetas de progreso, conmutador Lista/Mapa GPS y barra inferior fija).
       - `inspeccion` → `Registro de Inspección en 4 Pasos - SIFITUR Huamanga` (stepper de 4 pasos, captura y estado SHA-256, firma digitalizada, revisión y acta preliminar).
       - `actas` → `Historial y Actas Digitales - SIFITUR Huamanga` (filtros Todas/Conformes/Observadas/No Habido consultando `/inspecciones`).
       - `poltur` → `Soporte POLTUR y Protocolo de Campo - SIFITUR Huamanga` (asistencia policial y protocolo ante obstrucción Ley N° 29408).
    4. Rol `PRESTADOR`:
       - `padron` → `Portal del Prestador - Expediente y Subsanaciones` (encabezado de establecimiento, tarjeta de plazo, pliego de observaciones, carga de evidencias con conservación, constancia de descargos previos y cronología).
    5. Rol `ADMIN_TI`:
       - `usuarios` / `auditoria` / `roles` → `Administración de Usuarios, Roles y Bitácora de Auditoría - SIFITUR` (KPIs, filtro por rol/estado, tabla de funcionarios, modal/panel de alta/edición, matriz RBAC de 5 perfiles y bitácora inmutable de solo lectura).
       - `padron` e `indicadores` conservan las operaciones de consulta bajo la estética v2.

## 3. Compatibilidad con contratos y regresiones existentes

- **Decisión**: Preservar exactamente las rutas (`/`, `/directorio`, `/qr/:id`, `/verificar`), los endpoints `/api/v1/*`, los atributos accesibles clave (`Ir al contenido`, `Buscar prestador`, `Tipo de servicio`, `Distrito`, `Consultar`, `Ver ficha pública`, `Ingresar`, `Correo`, `Contraseña`, `Iniciar sesión`, `Nuevo operativo`, `Guardar ruta`, `Iniciar inspección`, `Confirmar inspección`, `Presentar descargo`, `Enviar descargo`) y las reglas de proyección pública (no exponer RUC ni datos restringidos en tarjetas públicas si el contrato público no los autoriza).
- **Justificación**: La Constitución de SIFITUR exige no romper los flujos ni las pruebas de regresión del Sprint 02 (`tests/interfaces-stitch.py`, `tests/*.spec.ts`).
