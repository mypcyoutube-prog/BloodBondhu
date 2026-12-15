process.env.NODE_ENV = 'test';
process.env.PORT = '4000';
// DB values can be overridden (CI runs the DB integration tests against a
// real MySQL service container with DB_USER=root etc.).
process.env.DB_HOST ??= '127.0.0.1';
process.env.DB_PORT ??= '3306';
process.env.DB_USER ??= 'test';
process.env.DB_PASSWORD ??= '';
process.env.DB_NAME ??= 'bloodbd_test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789abcdef0123456789abcdef';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789abcdef0123456789abcdef';
process.env.ACCESS_TTL = '15m';
process.env.REFRESH_TTL = '30d';
process.env.CORS_ORIGINS = 'http://localhost:5173';
process.env.DEV_AUTH_BYPASS = 'false';
