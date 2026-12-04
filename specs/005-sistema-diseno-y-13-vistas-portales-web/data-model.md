# Modelo de presentación y tokens — Rediseño SIFITUR Huamanga (Stitch v2)

## 1. Tokens del Sistema de Diseño (`SIFITUR Huamanga v2.0.0`)

| Token | Valor Hex | Uso principal |
|---|---|---|
| `--primary` | `#002622` | Botones primarios, sellos de énfasis, insignias institucionales |
| `--primary-hover` / `--primary-container` | `#0A3D38` | Estado hover, contenedores activos en barra lateral y superior |
| `--on-primary-container` | `#BCECE4` | Texto e íconos sobre esmeralda profundo |
| `--inverse-surface` | `#0F2421` | Cabeceras superiores fijas y pie institucional oscuro |
| `--secondary` | `#7C5713` | Categorías, acentos bronce y sellos exclusivos |
| `--accent` | `#B0853E` | Bordes activos, detalles jerárquicos y foco |
| `--secondary-container` | `#FFDEAE` | Contenedores cálidos de insignias bronce |
| `--secondary-fixed-dim` | `#F0BE71` | Botón de acceso destacado en cabecera oscura |
| `--surface` / `--background` | `#FBF9F6` | Lienzo base piedra sillar huamanguina |
| `--surface-container-low` | `#F5F3F0` | Paneles laterales y bloques suaves |
| `--surface-container` | `#EFEEEB` | Contenedores empotrados y chips |
| `--surface-dim` | `#EAE8E5` | Encabezados de tablas y separaciones |
| `--surface-container-lowest` | `#FFFFFF` | Tarjetas elevadas y campos de entrada |
| `--on-surface` | `#1B1C1A` | Títulos y lectura principal |
| `--on-surface-variant` | `#404847` | Subtítulos y descripciones |
| `--text-muted` / `--outline` | `#707977` | Metadatos, etiquetas secundarias y placeholders |
| `--border` / `--outline-variant` | `#DEDCD8` | Bordes finos de tarjetas y divisores |
| `--success` | `#0A5C4B` | Estados vigentes, conformes y validaciones exitosas |
| `--error` | `#BA1A1A` | Alertas críticas, vencimientos y errores |

## 2. Entidades de vista y estados en `publico/`

- **PrestadorPublico**: `id`, `nombre`, `categoria`, `distrito`, `direccion`, `fecha_actualizacion`, `formal` (proyección estricta sin campos restringidos).
- **EstadoConsultaPublica**: `cargando` (SSR), `resultados` (lista o vacío), `error503` (indisponibilidad), `qrValido` vs `qrInvalido`.

## 3. Entidades de vista y estados en `web/`

- **SesionInstitucional**: `acceso`, `renovacion`, `usuario { id, nombre, email, rol, prestador_id }`.
- **PestanaConsola**:
  - `ADMIN_TI`: `usuarios`, `auditoria`, `padron`, `indicadores`.
  - `COORDINADOR`: `rutas` (Operativos y rutas), `actas` (Expedientes y Sanciones), `descargos` (Subsanaciones dentro de Expedientes), `padron` (Credenciales QR y Padrón), `indicadores`.
  - `INSPECTOR`: `rutas` (Mis Rutas), `inspeccion` (Acta 4 pasos), `actas` (Historial y Actas Digitales), `poltur` (Soporte POLTUR).
  - `PRESTADOR`: `padron` (Portal del Prestador - Expediente y Subsanaciones).
- **EstadoInspeccionGuiada**: `paso` (`0..3`), `operacion` (UUID idempotente), `observacion`, `archivos { foto, firma }`, `borrador`, `recibo`.
