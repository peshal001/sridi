const settings = require("../../config.js");

const required = ["DATABASE_URL", "JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"];
for (const name of required) {
  if (!settings[name] || String(settings[name]).length < 16) {
    throw new Error(`Set a valid ${name} value in config.js.`);
  }
}

const clientOrigins = String(settings.CLIENT_URL || "http://localhost:8000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

if (clientOrigins.length === 0) {
  throw new Error("Set at least one valid CLIENT_URL in config.js.");
}

const env = {
  NODE_ENV: settings.NODE_ENV || "development",
  PORT: Number(settings.PORT || 8000),
  DATABASE_URL: settings.DATABASE_URL,
  JWT_ACCESS_SECRET: settings.JWT_ACCESS_SECRET,
  JWT_REFRESH_SECRET: settings.JWT_REFRESH_SECRET,
  JWT_ACCESS_EXPIRES_IN: settings.JWT_ACCESS_EXPIRES_IN || "15m",
  JWT_REFRESH_EXPIRES_IN: settings.JWT_REFRESH_EXPIRES_IN || "7d",
  PASSWORD_RESET_EXPIRES_IN: settings.PASSWORD_RESET_EXPIRES_IN || "30m",
  SMTP_HOST: settings.SMTP_HOST || "",
  SMTP_PORT: Number(settings.SMTP_PORT || 587),
  SMTP_USER: settings.SMTP_USER || "",
  SMTP_PASS: settings.SMTP_PASS || "",
  EMAIL_FROM: settings.EMAIL_FROM || "Sridi Real Estate <no-reply@sridi.example>",
  MAX_UPLOAD_FILES: Number(settings.MAX_UPLOAD_FILES || 10),
  MAX_UPLOAD_SIZE_MB: Number(settings.MAX_UPLOAD_SIZE_MB || 5),
  UPLOAD_DIR: settings.UPLOAD_DIR || "./uploads",
  CLIENT_URL: clientOrigins[0],
};

process.env.NODE_ENV = env.NODE_ENV;
process.env.DATABASE_URL = env.DATABASE_URL;

module.exports = {
  clientOrigins,
  env,
  isProduction: env.NODE_ENV === "production",
};
