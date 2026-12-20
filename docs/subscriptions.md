# Souscriptions

## Fonctionnalité

Une "souscription" est la _souscription d'un adhérent à un contrat_.

Elle représente l'engagement d'un adhérent à acheter les produits d'un producteur pendant une saison. C'est un mécanisme assez proche d'un _abonnement_.

La commande d'un produit est forcément faite dans le cadre d'une souscription.

## BDD

Les souscriptions sont stockées dans la table `Subscription`.

La relation `Subscription.userId` lie la souscription à un `User`

La relation optionnelle `Subscription.userId2` lie la souscription à un deuxième `User` et permet l'alternance de panier dans les contrats classiques.

La relation `Subscription.catalogId` lie la souscription à un `Catalog` (contrat)

Les champs `startDate` et `endDate` définissent les dates de la souscription qui doivent être "à l'intérieur" des dates du contrat. Une souscription peut être créée en cours d'année, ou interrompue en cours d'année. Il est également possible qu'un adhérent change de souscription en cours d'année ( cependant elles ne peuvent pas se chevaucher dans le temps).

## Code

### Saisie des souscriptions

Les souscriptions peuvent être saisies **par les adhérents** eux-même :
Le frontend est en TS (module `csaCatalog` en _React JS_) et le backend en Haxe (_API REST_, controllers dans `src/controller/api/*` ).

Les souscriptions peuvent aussi être saisies **par les administrateurs** de l'AMAP (avec plus de souplesse) : Tout est en haxe dans ce cas, l'administrateur saisit les souscriptions dans l'onglet "souscriptions" du catalogue. C'est le controller `SubscriptionAdmin` qui intervient à ce moment.

Les administrateurs peuvent saisir et modifier des souscriptions avec plus de souplesse qu'un adhérent, voir le flag `adminMode` dans `SubscriptionService`

### DefaultOrders

Le champs `Subscription.defaultOrders` permet de stocker en JSON une "commande par défaut".

Il est utile pour les **contrats classiques** : c'est là qu'on va stocker la commande de base, dupliquée pour chaque distribution via `Subscription.createRecurrentOrders()`.

Pour les **contrats variables** : C'est là qu'on va stocker la commande par défaut qui sera appliquée si le catalog a `distribMinOrdersTotal>0` (montant minimum à commander par distribution) et que l'adhérent n'a pas saisi de commande. Un cron horaire de camap-ts applique cette commande par défaut : voir [Commandes par défaut des contrats variables](crons.md#commandes-par-défaut-des-contrats-variables). Si elle est vide, il reproduit la commande de la distribution précédente.

### Commande à la première distribution

Quand un contrat variable a les deux minimums (par distribution et sur la durée du contrat), le parcours de souscription (`CsaCatalogRouter`) ne demande pas de commande par défaut mais des « commandes initiales », distribution par distribution (`CsaCatalogOrdersMobile`, mode `initialOrders`) : la commande par défaut est alors enregistrée vide. Le cron reproduit donc la commande précédente aux distributions sans commande, ce qui impose une commande à la première distribution.

Le front applique cette règle (`findInitialOrdersMinimumBreach()`, `modules/csaCatalog/initialOrders.ts`) : la commande de la première distribution non absente doit atteindre le minimum par distribution, les distributions suivantes peuvent rester sans commande, mais toute commande doit atteindre le minimum. Le contrôle côté serveur (`checkVarOrders()`, en Haxe) ne vérifie que les distributions qui ont une commande : un appel direct à l'API `POST /api/subscription` peut contourner la règle de la première distribution (dans ce cas, le cron ne commande rien et prévient le coordinateur).

### checkVarOrders (contrats variables)

La fonction `SubscriptionService.checkVarOrders()` sert à vérifier que la commande soumise remplit les conditions du contrat variable : minimum de commande par distribution (`distribMinOrdersTotal`) ou minimum de commande sur toute la durée du contrat ( `catalogMinOrdersTotal` ).

Dans ce dernier cas, si la souscription a une durée inférieure au contrat, on calcule le montant de commande minimum au prorata de la durée de la souscription via `SubscriptionService.getCatalogMinOrdersTotal()`

### Alternance de paniers (contrats classiques)

Il est possible de gérer une alternance de paniers dans les contrats classiques ( user et user2 de la souscription ).

Dans ce cas, le user et user2 de la souscription sont répercutés dans le user et user2 du `UserOrder`. C'est ensuite la fonction `getWhosTurn()` qui dit quel user peut récupérer la commande en fonction de la distribution.

Le flag `InvertSharedOrder` permet d'inverser l'alternance si besoin.

### Contrat PDF (mantis #332)

Le contrat papier d'une souscription (à imprimer et signer) est généré par **api-core** avec [pdfmake](http://pdfmake.org) :

- query GraphQL `subscriptionContract(subscriptionId: Int!)` qui renvoie `{ fileName, contentBase64 }` (`GqlAuthGuard`). Le PDF passe par GraphQL plutôt que par une route REST : le front appelle `/graphql` en relatif, relayé vers api-core par l'Apache de camap-hx (`apache/camap-static.conf`), ce qui évite toute configuration CORS / cookie / proxy supplémentaire ;
- activé catalogue par catalogue par l'option « Activer la génération de contrat PDF » (flag Haxe `CatalogFlags.ContractPdfEnabled`, index 6, case à cocher dans les options du formulaire de catalogue : cochée par défaut à la création d'un catalogue (constructeur `db.Catalog`), inchangée sur les catalogues existants, reprise du catalogue d'origine lors d'une duplication) : sans cette option, le bouton n'est pas affiché et la query renvoie une erreur 403 ;
- accessible au titulaire de la souscription (`userId` ou `userId2`) et aux personnes pouvant gérer le catalogue (`UserGroupsService.canManageCatalog`) ;
- code dans `packages/api-core/src/groups/subscription-contract/` :
  - `subscription-contract.resolver.ts` expose la query et contrôle l'accès ;
  - `subscription-contract.service.ts` charge les données (souscription, catalogue, producteur, coordinateur, distributions, paiements, logos) ;
  - `subscription-contract.builder.ts` contient les règles métier (fonctions pures, testées) ;
  - `subscription-contract-pdf.renderer.ts` met en page le PDF ;
  - `subscription-contract-html.ts` convertit la description HTML du catalogue (saisie avec TinyMCE) en paragraphes pdfmake avec `htmlparser2` : paragraphes, retours à la ligne, gras/italique/souligné/barré, couleurs, liens, titres, listes, alignement et retrait à gauche ; les autres balises sont rendues en texte, `script`/`style` sont ignorées ;
  - `subscription-contract.labels.ts` centralise les libellés.

Le document dépend de l'engagement du catalogue (`getContractKind`, mêmes règles que `Catalog.hasConstraints()` en Haxe) :

| Type | Condition | Titre | Total |
|---|---|---|---|
| `classic` | contrat AMAP classique | Contrat d'engagement | « Total du contrat » (total réel des commandes) |
| `variableDistribution` | variable, minimum par distribution > 0 | Contrat d'engagement | « Acompte » (commande par défaut × distributions effectives), régularisation en fin de contrat |
| `variableCatalog` | variable, minimum uniquement sur la durée du contrat | Contrat d'engagement | « Acompte » (commande par défaut) ou « Acompte (total commandé) » (commandes enregistrées) |
| `orderForm` | variable sans aucun minimum (0 € / 0 €) | **Bon de commande** | « Total commandé » ; pas de bloc Engagement, fichier `bon-de-commande-….pdf` |

Règles de calcul :

- seuls les produits souscrits (`Subscription.defaultOrders`, quantité > 0) apparaissent, au prix actuel du produit ;
- la période (en-tête et engagement) va de la première à la dernière distribution **de la souscription** : quand le catalogue a déjà commencé, elle débute à la prochaine distribution ; un bon de commande d'une seule distribution affiche « Le <date> » ;
- **contrat variable avec commande par défaut** : le total est estimé (total par distribution × distributions effectives) ; les minimums de commande sont rappelés, le minimum sur la durée du contrat étant calculé au prorata comme en Haxe (`floor`) et signalé comme tel quand la souscription ne couvre pas toutes les distributions du catalogue ;
- **contrat variable sans commande par défaut et bon de commande** : le PDF liste les commandes enregistrées (`UserOrder`) à la date d'édition, cumulées par produit et par prix (les commandes annulées sont ignorées), avec le total réel des commandes ;
- les parties sont le·la souscripteur·trice (à gauche) et le·la producteur·rice (à droite) ; le·la coordinateur·rice est affiché·e entre les deux, en retrait ;
- le règlement n'affiche pas les moyens de paiement (propres à chaque producteur) ; les chèques sont à l'ordre du producteur (`Vendor.name`) ;
- signatures : pas de « Lu et approuvé » (sans valeur s'il n'est pas manuscrit) ; côté producteur, « Fait à » est pré-rempli avec sa commune et la date de début de l'engagement ;
- les absences (`absentDistribIds`, tronquées à `absentDistribsMaxNb`) sont barrées dans le calendrier et déduites des distributions effectives, uniquement si le catalogue gère les absences (`hasAbsencesManagement`, comme en Haxe : contrat classique ou variable avec minimum par distribution, nombre d'absences et période d'absences renseignés) ; sinon les lignes « absences » et « distributions effectives » ne sont pas affichées et d'éventuels `absentDistribIds` résiduels sont ignorés ;
- l'e-mail et le téléphone du producteur respectent `Vendor.showEmail` / `Vendor.showPhone` ;
- la date de souscription n'étant pas stockée, le contrat affiche la période d'engagement et sa date d'édition.

Côté front, le neo-module `subscriptionContractButton` (props `subscriptionId` et `variant` : `button` par défaut ou `link`, requête dans `subscriptionContractButton.gql`) appelle la query puis enregistre le fichier (`lib/downloadBase64File.ts`). Il est utilisé dans le module `csaCatalog`, dans la page « Mes contrats » (macro `subscription`) et, en variante `link`, dans le menu « Gérer » de la liste des souscriptions d'un catalogue (`contractadmin/subscriptionadmin/default.mtt`). Dans ce menu, le module est monté directement dans le `<li>` par un script de la page, et non par la macro `$$neoModule` : celle-ci l'entoure d'un `<div>`, ce qui casse le style Bootstrap `.dropdown-menu > li > a`.
