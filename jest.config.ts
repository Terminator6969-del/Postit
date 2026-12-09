import type { Config } from 'jest';

const config: Config = {
  roots: ['<rootDir>/apps', '<rootDir>/libraries'],
  testEnvironment: 'node',
  testMatch: ['**/*.spec.ts'],
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: { isolatedModules: true } }],
  },
  moduleNameMapper: {
    '^@postitza/backend/(.*)$': '<rootDir>/apps/backend/src/$1',
    '^@postitza/helpers/(.*)$': '<rootDir>/libraries/helpers/src/$1',
    '^@postitza/nestjs-libraries/(.*)$': '<rootDir>/libraries/nestjs-libraries/src/$1',
  },
  coverageProvider: 'v8',
};

export default config;
