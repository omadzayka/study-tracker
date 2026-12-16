// The ONLY server file that reads process.env (seed.js imports this module too).
// Values are read once, converted, validated and exported as one frozen object.

const REQUIRED = ['MONGODB_URI'];

const missing = REQUIRED.filter((name) => !process.env[name]?.trim());
if (missing.length > 0) {
  console.error(`Missing required environment variable(s): ${missing.join(', ')}`);
  console.error('Copy server/.env.example to server/.env (development) or set them in Compose.');
  process.exit(1);
}

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(`PORT must be an integer between 1 and 65535 (got "${process.env.PORT}")`);
  process.exit(1);
}

const nodeEnv = process.env.NODE_ENV?.trim() || 'development';

const config = Object.freeze({
  port,
  host: '0.0.0.0',
  nodeEnv,
  isProduction: nodeEnv === 'production',
  mongodbUri: process.env.MONGODB_URI.trim(),
});

export default config;
