// Genera src/app/core/env.generated.ts a partir de variables de entorno o de frontend/.env.
// Angular no lee .env: el frontend se compila a archivos estáticos, así que los valores se
// incrustan al compilar. No pongas aquí secretos de verdad: todo termina en el JS del navegador.
// Prioridad: variable de entorno del proceso (útil en Docker/CI) > frontend/.env > vacío.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const KEYS = ['PRIMENG_LICENSE'];

function parseEnv(file) {
  if (!existsSync(file)) return {};
  const out = {};
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return out;
}

const fromFile = parseEnv(join(root, '.env'));
const values = Object.fromEntries(KEYS.map((k) => [k, process.env[k] ?? fromFile[k] ?? '']));

const body = `// Archivo generado por scripts/env.mjs: no lo edites ni lo subas a git.
export const ENV = {
  primengLicense: ${JSON.stringify(values.PRIMENG_LICENSE)},
} as const;
`;
writeFileSync(join(root, 'src/app/core/env.generated.ts'), body);

for (const k of KEYS) console.log(`[env] ${k}: ${values[k] ? 'definida' : 'VACÍA'}`);
