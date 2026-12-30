# Migrer un module de camap-hx vers camap-ts

Liste à suivre pour chaque page ou module migré. Copier les cases dans la description de la PR, et indiquer pourquoi quand une case ne s'applique pas.

## 1. Avant de coder

- [ ] Lister les règles et les cas du code hx, y compris les bizarreries, et décider lesquels garder.
- [ ] Lister les contrôles d'accès de chaque route hx (`@logged`, `@admin`, droits testés dans la méthode) : qui peut voir, qui peut modifier, dans quel état des données (producteur désactivé, catalogue terminé…).
- [ ] Lister les autres endroits, hx ou TS, qui lisent ou écrivent les mêmes données : une règle métier n'a qu'un seul propriétaire.
- [ ] Repérer les opérations GraphQL que le module utilise et qui figurent dans la liste d'exceptions `packages/api-core/test/operations-before-access-rule.ts`.

## 2. Droits d'accès de l'API

- [ ] Chaque opération nouvelle a son `describeAccess`, avec les cinq profils : non connecté, membre, gestionnaire du groupe, gestionnaire d'un autre groupe, super administrateur (voir [Tests](tests.md#droits-daccès-des-opérations-graphql)).
- [ ] Les opérations plus anciennes utilisées par le module reçoivent aussi leur `describeAccess`, et sont retirées de la liste d'exceptions. Ne jamais rien ajouter à cette liste.
- [ ] `test/operations-access.e2e-spec.ts` passe.
- [ ] Pour une mutation, `expectUnchanged` vérifie qu'un refus n'a rien modifié.
- [ ] Le groupe qui sert à vérifier le droit est lu en base à partir de l'objet (lieu, catalogue, distribution…), jamais repris d'un argument envoyé par le navigateur.
- [ ] Quand une opération reçoit plusieurs identifiants, ils sont vérifiés tous, et ensemble : le catalogue est bien celui du groupe, le membre aussi.
- [ ] Les champs ajoutés à un type GraphQL sont contrôlés eux aussi : un type est accessible par toutes les opérations qui le renvoient.
- [ ] Les données personnelles (email, téléphone, adresse) ne sont renvoyées qu'aux profils qui en ont besoin.
- [ ] Un état qui interdit la modification est vérifié par l'API, pas seulement par l'écran.

## 3. Pages et routes hx

- [ ] La route hx qui affiche le module garde son contrôle d'accès ; la tester non connecté, en membre et en gestionnaire d'un autre groupe.
- [ ] Les anciennes routes d'écriture (formulaires, suppression) sont retirées, ou gardent le même contrôle que l'API.
- [ ] Les arguments passés au module (`view.args`) sont limités au nécessaire : ils sont lisibles dans la page.

## 4. Textes saisis par les utilisateurs

- [ ] Tout HTML affiché avec `dangerouslySetInnerHTML` passe par `DOMPurify.sanitize`, au moment de l'affichage.
- [ ] Le HTML envoyé par mail est nettoyé côté serveur.
- [ ] Les liens saisis sont limités à `http` et `https`.
- [ ] Essayer dans chaque champ texte `</script><script>window.essai=1</script>` et `<img src=x onerror="window.essai=1">`, puis ouvrir toutes les pages qui affichent ce champ, hx comprises : `window.essai` doit rester `undefined`.

## 5. Tests

- [ ] api-core : règles métier en tests unitaires, resolvers en e2e avec la base de données.
- [ ] front-core : formulaires, erreurs, états vides, lecture seule, champs facultatifs absents (logo, position…).
- [ ] Calculs et mails : résultats hx et TS comparés sur les mêmes données, avant de retirer le code hx.
- [ ] Chaque bug corrigé a un test qui échoue sans le correctif.

## 6. Recette et retrait du code hx

- [ ] Recette dans le navigateur avec chaque profil, sur ordinateur et sur mobile.
- [ ] Données anciennes essayées : champs vides, texte simple là où l'éditeur produit du HTML.
- [ ] Code hx, templates, traductions et paramètres devenus inutiles retirés une fois les tests passés en CI et la recette validée.
- [ ] Documentation à jour (`conf.md`, `neo-modules.md`…).
