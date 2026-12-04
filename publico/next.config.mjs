import path from 'node:path';
import { fileURLToPath } from 'node:url';
const directorio=path.dirname(fileURLToPath(import.meta.url));
export default {outputFileTracingRoot:path.join(directorio,'..')};
