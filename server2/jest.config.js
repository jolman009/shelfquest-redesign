export default {
  testEnvironment: 'node',
  clearMocks: true,
  restoreMocks: true,
  testTimeout: 10000,
  verbose: true,
  // Force Jest to exit after the run. Tests pass but the process kept the event
  // loop alive (open DB pool / listening server / intervals), so CI hung to the
  // 30-min job timeout. TODO: close those handles in setupTests afterAll and
  // drop this. See CI "Server Tests".
  forceExit: true,
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html', 'json-summary'],
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/server.js',
    '!src/setupTests.js',
    '!**/node_modules/**',
    '!**/*.test.js'
  ],
  testMatch: [
    '**/tests/**/*.test.js',
    '**/src/**/*.test.js',
    '**/__tests__/**/*.js'
  ],
  setupFilesAfterEnv: ['<rootDir>/src/setupTests.js']
}
