/** Default test env when not set (unit tests; integration uses RUN_INTEGRATION_TESTS=1) */
process.env.JWT_SECRET ??= "test-jwt-secret-min-16-chars";
process.env.DATABASE_URL ??= "postgresql://godai:godai@127.0.0.1:5433/godai";
