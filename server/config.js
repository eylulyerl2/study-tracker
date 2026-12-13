// The only server file that reads process.env (seed.js imports this module as well).
// The environment is read once, converted and checked here, and exported as one frozen object.

const REQUIRED = ['MONGODB_URI'];
const NODE_ENVS = ['development', 'production', 'test'];

function fail(lines) {
  for (const line of lines) {
    console.error(line);
  }
  process.exit(1);
}

// Required variables: stop at once, and name every missing one.
const missing = REQUIRED.filter((name) => !process.env[name] || process.env[name].trim() === '');
if (missing.length > 0) {
  fail([
    `Missing required environment variable(s): ${missing.join(', ')}.`,
    'Without Docker: copy server/.env.example to server/.env and fill it in.',
    'With Docker Compose: copy .env.example to .env in the project root and fill it in.',
  ]);
}

// PORT is optional (default 3000) but must be a whole number between 1 and 65535.
const rawPort = process.env.PORT?.trim() || '3000';
const port = Number(rawPort);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  fail([`PORT must be a whole number between 1 and 65535, got "${rawPort}".`]);
}

// NODE_ENV is optional (default development) but must be one of the known values.
const nodeEnv = process.env.NODE_ENV?.trim() || 'development';
if (!NODE_ENVS.includes(nodeEnv)) {
  fail([`NODE_ENV must be one of ${NODE_ENVS.join(', ')}, got "${nodeEnv}".`]);
}

export const config = Object.freeze({
  port,
  nodeEnv,
  isProduction: nodeEnv === 'production',
  mongodbUri: process.env.MONGODB_URI.trim(),
});