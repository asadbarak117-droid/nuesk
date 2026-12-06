import "dotenv/config";

const nodeEnv = process.env.NODE_ENV ?? "development";

function required(name, fallback) {
  const value = process.env[name]?.trim() ?? fallback;

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

// JWT configuration
const jwtSecret = required("JWT_SECRET");

if (jwtSecret.length < 32) {
  throw new Error("JWT_SECRET must contain at least 32 characters");
}

// Server configuration
const port = Number(process.env.PORT ?? 5000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be a valid TCP port");
}

// Password hashing configuration
const bcryptRounds = Number(process.env.BCRYPT_ROUNDS ?? 12);

if (!Number.isInteger(bcryptRounds) || bcryptRounds < 10 || bcryptRounds > 15) {
  throw new Error("BCRYPT_ROUNDS must be between 10 and 15");
}

// Frontend URL configuration
const clientUrl = required(
  "CLIENT_URL",
  nodeEnv === "production" ? undefined : "http://localhost:5173",
);

// Chrome extension origin
const extensionOrigin = process.env.EXTENSION_ORIGIN?.trim() ?? "";

// Validate frontend URL
function validateClientUrl(origin) {
  let parsed;

  try {
    parsed = new URL(origin);
  } catch {
    throw new Error(`Invalid CLIENT_URL: ${origin}`);
  }

  if (
    !["http:", "https:"].includes(parsed.protocol) ||
    parsed.origin !== origin ||
    parsed.username ||
    parsed.password
  ) {
    throw new Error(
      `CLIENT_URL must be an exact HTTP or HTTPS origin: ${origin}`,
    );
  }
}

// Validate Chrome extension URL
function validateExtensionOrigin(origin) {
  let parsed;

  try {
    parsed = new URL(origin);
  } catch {
    throw new Error(`Invalid EXTENSION_ORIGIN: ${origin}`);
  }

  const extensionIdPattern = /^[a-p]{32}$/;

  if (
    parsed.protocol !== "chrome-extension:" ||
    !extensionIdPattern.test(parsed.hostname) ||
    !["", "/"].includes(parsed.pathname) ||
    parsed.search ||
    parsed.hash ||
    parsed.username ||
    parsed.password
  ) {
    throw new Error(
      `EXTENSION_ORIGIN must be chrome-extension:// followed by a valid 32-character extension ID: ${origin}`,
    );
  }
}

// Run validation
validateClientUrl(clientUrl);

if (extensionOrigin) {
  validateExtensionOrigin(extensionOrigin);
}

// MongoDB configuration
const mongoUri = required("MONGODB_URI");

let parsedMongoUri;

try {
  parsedMongoUri = new URL(mongoUri);
} catch {
  throw new Error("MONGODB_URI must be a valid MongoDB connection URL");
}

if (!["mongodb:", "mongodb+srv:"].includes(parsedMongoUri.protocol)) {
  throw new Error("MONGODB_URI must use mongodb:// or mongodb+srv://");
}

// Export validated configuration
export const env = Object.freeze({
  port,
  nodeEnv,
  mongoUri,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "1h",
  bcryptRounds,
  corsOrigins: [clientUrl, ...(extensionOrigin ? [extensionOrigin] : [])],
});
