# Paiements

## Fonctionnalité

La gestion des paiements de CAMAP permet de suivre les paiements des adhérents des AMAP.

Son mode de fonctionnement est inspiré de la [comptabilité en partie double](https://fr.wikipedia.org/wiki/Comptabilit%C3%A9_en_partie_double) utilisée par toutes les entreprises :

-   des lignes représentent des **dettes** (_par exemple quand l'adhérent souscrit à un contrat, il doit payer une certaine somme pour la totalité des produits commandés_)
-   des lignes représentent des **paiements** ( _par exemple lorsqu'un adhérent paye l'intégralité ou une partie de sa souscription_ )

Le **solde** d'un adhérent correspond à l'addition de toutes ces opérations.

L'objectif est que chaque membre aie un solde à zéro, ce qui veut dire qu'il n'a ni dettes (ou _ardoise_), ni crédit (ou _avoir_) auprès des producteurs ou de l'AMAP.

## BDD

La table `Operation` a 2 relations vers `User.id` et `Group.id`. Les opérations n'existent que dans le contexte d'un groupe, il n'y a aucune porosité entre les groupes, un utilisateur a autant de soldes que de groupes dont il est membre.

Le champs `type` correspond à l'enum [OperationType](https://github.com/CAMAP-APP/camap-ts/blob/master/packages/api-core/src/payments/OperationType.ts) et définit le type d'opération

```
export enum OperationType {
  Order,              //Non utilisé sur CAMAP
  SubscriptionTotal,  //Dette correspondant au total à payer d'une souscription.
  Payment,            //Opération de paiement
  Membership,         //Dette correspondant à une adhésion à payer à l'AMAP
}
```

Le champs `amount` représente le montant de l'opération, il est négatif pour les opérations de dette (_SubscriptionTotal, Membership_) et positif pour les opérations de paiement.

Le champs `pending`, s'il est à `true` veut dire que le paiement est en attente de vérification (_comme un paiement en ligne non finalisé, ou un virement/paiement en liquide qui doit être confirmé par un administrateur_). Ce champs n'est plus utilisé dans CAMAP, puisque les administrateurs saisissent eux même les paiements, on considère donc qu'il est certain que le paiement a été fait.

La relation vers `Basket.id` n'est pas utilisée dans CAMAP (paiement pour un seul panier)

La relation vers `Subscription.id` est utilisée pour les opérations de type `SubscriptionTotal` pour dire à quelle souscription correspond cette dette.

La relation `Relation` référence une autre opération. Elle est utilisée pour les opérations de paiement pour indiquer quelle dette ce paiement honore.

Le champs `data` permet de stocker des informations additionnelles en JSON en fonction du type de l'opération. Il sert par exemple à préciser quel moyen de paiement a été utilisé pour un paiement. Dans de futurs développements, il pourra servir à stocker une référence de paiement en ligne, de paiement TPE, de [mandat RUM](https://www.hellobank.fr/lexique/reference-unique-de-mandat-rum/) ou de virement.

## Solde enregistré et solde calculé

Le solde d'un membre est enregistré dans `UserGroup.balance`. Il ne compte que les opérations **rattachées à une souscription** (`Operation.subscriptionId`) commencée à partir de 2023. Il doit donc être recalculé (`PaymentsService.updateUserBalance()`) **après** toute création, modification, suppression ou réattribution d'opération, une fois l'opération rattachée à sa souscription. De même, toute modification de commandes doit être suivie de `createOrUpdateTotalOperation()`, qui met à jour l'opération « Total Commandes » puis le solde.

La page des soldes des membres (NeoModule `memberBalances`) n'utilise pas la valeur enregistrée : elle recalcule les soldes de tout le groupe en une requête (`PaymentsService.getGroupBalances()`).

Un cron corrige chaque nuit les écarts restants : voir [Vérification des soldes](crons.md#vérification-des-soldes).

## Contrats alternés : chaque membre paie sa part

Une souscription alternée a un titulaire (`Subscription.userId`) et un second membre (`userId2`). Depuis l'ajout de `Subscription.splitPayments`, chacun doit et paie **les paniers qui lui reviennent** :

-   `splitPayments` est mis à `true` par camap-hx à la **création** de toute souscription (sans effet tant qu'il n'y a pas de second membre). Les souscriptions plus anciennes gardent `false` : leur titulaire porte tout le montant ;
-   le panier d'une distribution revient au titulaire ou au second membre selon le rang de la distribution dans le catalogue (`UserOrder.getWhosTurn()` de camap-hx), en tenant compte de l'inversion de chaque produit (`OrderFlags.InvertSharedOrder`). Une absence réduit la part du membre dont c'était le tour ;
-   il y a une opération « Total Commandes » **par membre**, et les paiements sont au nom du membre qui paie. Le solde global de chacun ne compte donc que sa part ;
-   ajouter, déplacer ou supprimer une distribution change le tour des suivantes, donc les parts : elles sont recalculées à la prochaine mise à jour des commandes, à l'ouverture de la page des paiements, ou par le cron de nuit.

Les parts sont calculées par `SubscriptionSharesService.getShares()` en TS et par `Subscription.getShares()` en Haxe : **toute modification de la règle doit être faite des deux côtés**. Le calcul reste nécessaire en Haxe, car le total est écrit dans la même transaction que les commandes.

La page des paiements d'une souscription (NeoModule `subscriptionPayments`) montre la part de chaque membre au gestionnaire, et seulement la sienne à un membre. La saisie en masse a une ligne par membre.

## Contrats non soldés

Deux listes montrent les souscriptions dont le solde est négatif (paiements inférieurs aux commandes), commencées à partir de 2023 :

-   NeoModule `unsettledCatalogs` (`/contractAdmin/unsettled`, bouton « Catalogues non soldés » de la page Catalogues) : les catalogues **terminés** du groupe, limités à ceux que l'utilisateur gère. Les trop-perçus ne sont ni affichés ni déduits du total ;
-   NeoModule `memberUnsettledSubscriptions` (fiche d'un membre, et page « Mes contrats » du membre lui-même, NeoModule `myContracts`) : les contrats **terminés** du membre. Ceux en cours sont déjà sur ces deux pages, avec leur solde (NeoModules `myContracts` et `memberContracts`). Un bloc replié y liste aussi, page par page, tous les contrats terminés commencés à partir de 2023 (`endedContracts`), soldés ou non. Une souscription alternée n'apparaît que chez son titulaire, sauf si les membres se partagent le paiement : chacun voit alors sa part. Le lien vers les paiements n'est affiché que si l'utilisateur gère le catalogue ; sur « Mes contrats » (`isOwnPage`), il mène à la page de paiements du membre.

Le solde d'une souscription est calculé à partir de ses paiements et de ses commandes (`SubscriptionSharesService.getShares()`), et non de l'opération « Total Commandes ». Pour un contrat terminé, cette opération n'est pas corrigée la nuit : la somme des contrats peut donc différer du solde global du membre.

## Code

L'entité `Operation` est représentée par [Operation.hx](https://github.com/CAMAP-APP/camap-hx/blob/master/src/db/Operation.hx) en Haxe et par [operation.entity.ts](https://github.com/CAMAP-APP/camap-ts/blob/master/packages/api-core/src/payments/entities/operation.entity.ts) en TS.

Les fonctions de base de paiement sont gérées dans `PaymentService`, mais on en trouve aussi dans `SubscriptionService` qui gère les souscriptions aux contrats.

Le calcul des soldes [se fait dans le PaymentService](https://github.com/CAMAP-APP/camap-hx/blob/master/src/service/PaymentService.hx#L343)

Exemple : [on voit ici comment le SubscriptionService](https://github.com/CAMAP-APP/camap-hx/blob/master/src/service/SubscriptionService.hx#L1003) met à jour (ou créé) l'opération de paiement avec comme `amount` le total de la souscription obtenu via `subscription.getTotalPrice()`

Exemple : [saisie d'une opération de paiement](https://github.com/CAMAP-APP/camap-hx/blob/master/src/controller/SubscriptionAdmin.hx#L451) dans le controller d'administration des souscriptions `SubscriptionAdmin.hx`
