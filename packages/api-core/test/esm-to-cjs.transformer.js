// Jest 27 cannot load ES modules from node_modules. Node 24 loads them at
// runtime (require(esm)), so only the tests need them turned into CommonJS.
// Used for the ESM-only dependencies of sanitize-html (htmlparser2 and its
// dom* / entities packages), see `transformIgnorePatterns` in the Jest configs.
const ts = require('typescript');

module.exports = {
  process(sourceText, sourcePath) {
    return ts.transpileModule(sourceText, {
      fileName: sourcePath,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2021,
        esModuleInterop: true,
        allowJs: true,
      },
    }).outputText;
  },
};
