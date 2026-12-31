// Local settings for the single JavaScript server.
// Update DATABASE_URL and the JWT secrets before using a shared or public server.
module.exports = {
  NODE_ENV: "development",
  PORT: 8000,
  CLIENT_URL: "http://localhost:8000,http://127.0.0.1:8000",
  DATABASE_URL: "mysql://root:@127.0.0.1:3306/sridi_real_estate",
  JWT_ACCESS_SECRET: "replace-this-dev-access-secret-32-chars",
  JWT_REFRESH_SECRET: "replace-this-dev-refresh-secret-32-chars",
  JWT_ACCESS_EXPIRES_IN: "15m",
  JWT_REFRESH_EXPIRES_IN: "7d",
  PASSWORD_RESET_EXPIRES_IN: "30m",
  SMTP_HOST: "",
  SMTP_PORT: 587,
  SMTP_USER: "",
  SMTP_PASS: "",
  EMAIL_FROM: "Sridi Real Estate <no-reply@sridi.example>",
  MAX_UPLOAD_FILES: 10,
  MAX_UPLOAD_SIZE_MB: 5,
  UPLOAD_DIR: "./uploads",
};
