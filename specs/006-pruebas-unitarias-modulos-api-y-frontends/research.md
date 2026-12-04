# Investigación técnica — Suite integral de pruebas unitarias reales

## 1. Ejecución unificada en Jest (`npm test`)

- **Decisión**: Ejecutar todas las pruebas unitarias (backend TypeScript y frontend React/Next.js) bajo `jest --runInBand`, manteniendo `node` por defecto para backend y habilitando `@jest-environment jsdom` en las suites de componentes frontend.
- **Justificación**: El flujo de CI (`.github/workflows/ci.yml`) ejecuta `npm test` y `npm run test:cov`. Integrar el frontend en Jest garantiza que una sola corrida verifique toda la base de código sin romper los scripts existentes.
- **Módulos auxiliares**: Instalar `jest-environment-jsdom`, `@testing-library/react`, `@types/react` y `@types/react-dom` como `devDependencies` (actualizando `package-lock.json` para que `npm ci` siga funcionando), y configurar `ts-jest` con `allowJs: true` y `jsx: 'react-jsx'` + mocks de `.css`, `next/navigation` y `next/server`.

## 2. Testabilidad de `web/src/main.jsx` sin `import.meta`

- **Decisión**: Extraer el componente raíz `App` y los helpers de sesión/API a `web/src/App.jsx` recibiendo `base` y `portal` por props con valores por defecto, dejando en `web/src/main.jsx` únicamente la lectura de `import.meta.env` y `createRoot(...).render(...)`.
- **Justificación**: `ts-jest` en CommonJS no soporta `import.meta` por defecto sin cambiar la configuración global del backend; separar `App.jsx` mejora la modularidad y permite probar el flujo completo de login, recuperación, cambio de rol y navegación de `App` en Jest con `fetch` controlado.

## 3. Reglas de calidad (anti-smoke tests)

- Cada prueba debe comprobar comportamiento observable, invariantes de dominio, validaciones de entrada, códigos/excepciones (`UnauthorizedException`, `ForbiddenException`, `ConflictException`, `BadRequestException`), degradación ante fallos (`SIN_REDIS`, correo fallido, firmas SHA-256 manipuladas), o transiciones reales de estado en el DOM tras eventos del usuario.
