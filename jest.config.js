module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  clearMocks: true,
  coverageDirectory: 'coverage',
  roots: ['<rootDir>/tests'],
  testMatch: [
    '**/?(*.)+(spec|test).[tj]s?(x)',
  ],
};