module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts', 'node'],
  rootDir: 'src',
  testRegex: '.spec.ts$',
  // List each test, as the e2e run does with --verbose
  verbose: true,
  transform: {
    // ESM-only dependencies of sanitize-html (must come before ts-jest)
    '[/\\\\]node_modules[/\\\\]sanitize-html[/\\\\]node_modules[/\\\\].+\\.js$':
      '<rootDir>/../test/esm-to-cjs.transformer.js',
    // Only TypeScript: other .js files are already CommonJS (ts-jest would
    // only warn that it cannot compile them without `allowJs`)
    '^.+\\.ts$': 'ts-jest',
  },
  transformIgnorePatterns: [
    '^(?!.*[/\\\\]node_modules[/\\\\]sanitize-html[/\\\\]node_modules[/\\\\]).*[/\\\\]node_modules[/\\\\]',
  ],
  resolver: '<rootDir>/../test/jest-resolver.js',
  coverageDirectory: '../coverage',
  collectCoverageFrom: ['**/*.ts', '!main.ts', '!**/*.{module,entity,type,input}.ts'],
  testEnvironment: '<rootDir>/../test/jest-node-environment.js',
  // Resolve absolute imports such as `src/users/models/user.entity`
  modulePaths: ['<rootDir>/..'],
  // Jest 27 ignores package.json `exports`: map the affected entry points by hand
  moduleNameMapper: {
    // axios resolves to its ESM build by default, which Jest 27 cannot load
    '^axios$': '<rootDir>/../node_modules/axios/dist/node/axios.cjs',
    // sharp loads its prebuilt binary through `@img/sharp-<platform>/sharp.node`
    '^@img/(sharp-[^/]+)/sharp\\.node$': '<rootDir>/../node_modules/@img/$1/lib/$1.node',
  },
};
