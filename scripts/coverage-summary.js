/**
 * Résumé en Markdown de la couverture des tests, à partir des rapports de
 * docker-compose.test.yml (COVERAGE=1). Informatif : aucun seuil.
 *
 *   node scripts/coverage-summary.js <dossier des rapports>
 */
const { existsSync, readFileSync } = require('fs');
const { join } = require('path');

// Les unitaires et les e2e d'api-core couvrent des parties différentes : on les réunit
const PACKAGES = [
  { name: 'api-core', reports: ['api-unit', 'api-e2e'] },
  { name: 'front-core', reports: ['front-core'] },
  { name: 'camap-common', reports: ['camap-common'] },
];
const EXCLUDED =
  /\/src\/((dev|dev-tools|mocks|migrations|cli|gql)\/|main\.ts$)|\.(module|entity|type|input)\.ts$|\.(spec|stories)\.tsx?$|\.d\.ts$/;
// Dans front-core, `X.module.tsx` est un écran : seul `.module.ts` (NestJS) est exclu

const keepHighest = (hits, key, count) => {
  hits.set(key, Math.max(hits.get(key) || 0, count));
};

/** Les deux configurations Jest ne numérotent pas les instructions de la même façon : on compare les positions. */
const readHits = (files) => {
  const hits = { lines: new Map(), branches: new Map(), functions: new Map() };
  files.forEach((file) => {
    Object.entries(JSON.parse(readFileSync(file, 'utf8'))).forEach(([path, coverage]) => {
      if (EXCLUDED.test(path)) return;
      Object.entries(coverage.statementMap).forEach(([id, { start }]) =>
        keepHighest(hits.lines, `${path}:${start.line}`, coverage.s[id]),
      );
      Object.entries(coverage.fnMap).forEach(([id, { loc }]) =>
        keepHighest(hits.functions, `${path}:${loc.start.line}`, coverage.f[id]),
      );
      Object.entries(coverage.branchMap).forEach(([id, { loc, type }]) =>
        coverage.b[id].forEach((count, index) =>
          keepHighest(hits.branches, `${path}:${loc.start.line}:${type}:${index}`, count),
        ),
      );
    });
  });
  return hits;
};

const formatRate = (hits) => {
  if (hits.size === 0) return '-';
  const covered = [...hits.values()].filter((count) => count > 0).length;
  return `${((100 * covered) / hits.size).toFixed(1)} %`;
};

const directory = process.argv[2];
if (!directory) {
  console.error('Usage : node scripts/coverage-summary.js <dossier des rapports>');
  process.exit(1);
}

const rows = PACKAGES.map(({ name, reports }) => {
  const files = reports.map((report) => join(directory, report, 'coverage-final.json'));
  if (!files.every(existsSync)) return `| ${name} | rapport absent | | |`;
  const { lines, branches, functions } = readHits(files);
  return `| ${name} | ${formatRate(lines)} | ${formatRate(branches)} | ${formatRate(functions)} |`;
});

console.log(
  [
    '## Couverture des tests',
    '',
    '| Package | Lignes | Branches | Fonctions |',
    '| --- | --- | --- | --- |',
    ...rows,
    '',
    'À titre indicatif, sans seuil. api-core : unitaires et e2e réunis.',
  ].join('\n'),
);
