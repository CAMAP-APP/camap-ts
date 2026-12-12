# Tests

Le code TS utilise Jest pour les tests unitaires et e2e (end to end). Les tests en Haxe (camap-hx) sont tombés en désuétude.

| Package | Jest | Tests | Lancés en CI |
| --- | --- | --- | --- |
| `api-core` | 27 (ts-jest) | unitaires `src/**/*.spec.ts`, e2e `test/**/*.e2e-spec.ts` (MySQL) | oui |
| `front-core` | 28 (babel-jest, jsdom) | `src/**/*.spec.tsx`, sauf `src/components` (obsolètes) | oui |
| `camap-common` | 30 | `src/**/*.spec.ts` | non : ils échouent en l'état avant même de s'exécuter (`Cannot use import statement outside a module`, syntaxe TypeScript non reconnue), configuration Jest/Babel à réparer |

## Lancer tous les tests dans Docker (recommandé)

`docker-compose.test.yml` fournit un MySQL 8 configuré et un conteneur Node 24 qui copie les sources (le dépôt et les `node_modules` de l'hôte ne sont ni modifiés ni utilisés), puis lance :

1. les tests unitaires d'api-core ;
2. les tests e2e d'api-core ;
3. les tests de front-core, hors `src/components`.

```bash
docker compose -f docker-compose.test.yml run --rm tests
docker compose -f docker-compose.test.yml down
```

Les `node_modules` et le cache npm sont conservés dans des volumes Docker pour accélérer les lancements suivants (`down -v` pour les supprimer). Le premier lancement prend environ 4 minutes.

## Intégration continue

Le workflow `.github/workflows/tests.yml` lance la même commande sur chaque pull request vers `staging` ou `master`, et à la demande (*Actions › Tests (camap-ts) › Run workflow*). Le cache npm est un dossier du runner (variable `NPM_CACHE`) conservé entre les lancements par `actions/cache`, avec pour clé les `package-lock.json`.

Le check **« Tests api-core et front-core »** est obligatoire pour fusionner dans `staging` et `master` (protection des branches). En conséquence :

- ne pas renommer le job (`name:` dans `tests.yml`) sans mettre à jour la protection des branches : GitHub attendrait indéfiniment un check qui n'existe plus ;
- ne pas ajouter de filtre `paths` au workflow : une PR non concernée n'aurait jamais le check et ne pourrait pas être fusionnée.

Les workflows `publish-*.yml` et `docker-publish.yml` ne lancent pas de tests : ils construisent et publient l'image.

## Lancer les tests sans Docker

### Prérequis

- Node 24 (version de `engines` dans `package.json`) et un `npm install` à la racine. Le `postinstall` installe les packages avec `--ignore-scripts` puis recompile `bcrypt` pour la plateforme courante.
- `camap-common` doit être buildé : `npm run build:common` depuis la racine.
- Tests e2e : un MySQL 8 tel que décrit dans `.env.test` à la racine (`localhost:3306`, `root`/`root`, base `test`) :
  - **sans** `STRICT_TRANS_TABLES` dans `sql_mode` (cf. `mysql/my.cnf`), sinon le générateur de dataset échoue (`Field 'lang' doesn't have a default value`) ;
  - le schéma est recréé à partir des entités au lancement de chaque suite (`initTestApp`) : **ne jamais pointer `.env.test` vers une base contenant des données utiles**.

### api-core

Depuis `packages/api-core` (le `package.json` racine ne définit pas de script `test`) :

| Commande | Rôle |
| --- | --- |
| `npm run test ['<filtre>']` | tests unitaires (`src/**/*.spec.ts`), avec `TZ=UTC` |
| `npm run test:e2e ['<filtre>']` | tests e2e (`test/**/*.e2e-spec.ts`), avec `TZ=UTC`, en série (`-i`) car toutes les suites partagent la base ; compile d'abord les templates de mails (`pretest:e2e` → `mails/dist`) |
| `npm run test:cov` | couverture des tests unitaires |
| `npm run test:watch` | tests unitaires en mode watch |
| `npm run tsc` | vérification des types, tests compris (`tsconfig.check.json`) ; non lancée par la CI |

Filtre : [documentation Jest](https://jestjs.io/docs/cli#jest-regexfortestfiles).

Les tests tournent avec `NODE_ENV=test` ([documentation Jest](https://jestjs.io/docs/environment-variables#node_env)), ce qui a pour effet :

- Nest et TypeORM sont initialisés à partir de `.env.test` (au lieu de `.env`) ;
- aucun mail n'est envoyé ni enregistré (`MailsService`). Le rendu des templates est testé à part (`test/mails-render.e2e-spec.ts`).

Les deux scripts utilisent `--forceExit` : le message « Force exiting Jest: Have you considered using `--detectOpenHandles` » s'affiche à chaque lancement et n'indique pas une erreur.

### front-core

Depuis `packages/front-core` : `npm run test` (ou `npm run test:watch`). Pour reproduire la CI :

```bash
npm run test -- --testPathIgnorePatterns /src/components/
```

## Configuration Jest d'api-core

Jest 27 nécessite quelques adaptations, présentes à l'identique dans `jest.config.js` (unitaires) et `test/jest-e2e.json` (e2e) :

- `modulePaths` : résolution des imports absolus `src/...` ;
- `test/jest-node-environment.js` : environnement qui expose les globals de Node 24 (`ReadableStream`, `Blob`…) utilisés par `undici` ;
- `moduleNameMapper` : Jest 27 ignore le champ `exports` des `package.json` ; `axios` (build CommonJS) et le binaire de `sharp` sont donc mappés explicitement ;
- `test/jest-resolver.js` : quand la résolution de Jest échoue, repli sur celle de Node, qui respecte `exports` (ex. `entities/decode`, importé par `htmlparser2`) ;
- `test/esm-to-cjs.transformer.js` : convertit en CommonJS les dépendances ESM de `sanitize-html` (`htmlparser2`, `dom*`, `entities`), que Jest 27 ne sait pas charger ; voir `transform` et `transformIgnorePatterns`.

Les tests e2e ont un délai de 18 s par test (`testTimeout`).

## Configuration Jest de front-core

Jest 28 avec `jest-environment-jsdom` et `babel-jest` ; utilitaires de test dans `packages/front-core/test` (`setupTests.js`, i18n, MUI pickers).

Les specs de `src/components` sont antérieures à la migration MUI v5 / React 18 et ne passent plus (`@testing-library/react` 10, assertions sur l'ancien DOM MUI v4, import de `test/fix-react-16-8` absent) ; elles restent à réécrire. Une fois réparées, retirer l'exclusion `--testPathIgnorePatterns /src/components/` de `docker-compose.test.yml`.
