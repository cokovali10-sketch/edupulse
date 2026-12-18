// Deterministic environment for the test suite. Database paths are assigned per test file
// by freshDb() in tests/helpers.ts so no test ever touches the development database.
process.env.AUTH_SECRET = "test-only-secret-do-not-use-in-production";
process.env.RATE_LIMIT_PER_MIN = "100000";
