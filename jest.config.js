// Test configuration (openspec add-test-suite, design D1/D2/D7/D10/D15).
/** @type {import('jest').Config} */
module.exports = {
  preset: "jest-expo",
  // Jest hands tests a copy of `process`; this environment reaches the real TZ (D7).
  testEnvironment: "<rootDir>/test/setup/environment.js",
  // Reanimated 4's own Jest resolver: it picks the non-native sources its mock needs.
  resolver: "react-native-reanimated/jest/resolver",
  globalSetup: "<rootDir>/test/setup/global-setup.js",
  setupFilesAfterEnv: ["<rootDir>/test/setup/after-env.ts"],
  // src is a root so coverage also counts source files no test imports.
  roots: ["<rootDir>/__tests__", "<rootDir>/src"],
  testMatch: ["<rootDir>/__tests__/**/*.test.ts", "<rootDir>/__tests__/**/*.test.tsx"],
  moduleNameMapper: {
    // Listed before the preset's `@/*` mapping, which would look under src/.
    "^expo-sqlite$": "<rootDir>/test/sqlite/expo-sqlite.ts",
    "^@react-native-community/slider$": "<rootDir>/test/mocks/slider.tsx",
    "^@react-native-community/datetimepicker$": "<rootDir>/test/mocks/datetimepicker.tsx",
    "^expo-symbols$": "<rootDir>/test/mocks/symbols.tsx",
    "^react-native-svg$": "<rootDir>/test/mocks/svg.tsx",
    "^@/modules/volume-key$": "<rootDir>/test/mocks/volume-key.ts",
    "^@/components/splash-overlay$": "<rootDir>/test/mocks/splash-overlay.tsx",
    "^expo-splash-screen$": "<rootDir>/test/mocks/splash-screen.ts",
  },
  collectCoverageFrom: ["src/**/*.{ts,tsx}", "!src/**/*.web.*"],
  // The measured values, rounded down to the nearest 5 (design D15).
  coverageThreshold: {
    "./src/db/": { lines: 100, branches: 100 },
    "./src/services/": { lines: 100, branches: 95 },
    "./src/utils/": { lines: 100, branches: 100 },
  },
  testTimeout: 30000,
};
