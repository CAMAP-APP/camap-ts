# Crons

## En Haxe

Les taĉhes de cron sont rassemblées dans le controller `Cron.hx` et sont rassemblées en 3 groupes :

-   les taches quotidiennes, habituellement executées la nuit (_daily cron_)
-   les tâches qui s'exécutent toutes les heures (_hourly cron_)
-   les tâches qui s'éxécutent toutes les minutes

Comme pour les app en PHP, il est nécéssaire de programmer la `crontab` sur le serveur :

```
* * * * * cd /var/vhosts/camap/www/ && /usr/local/bin/neko index.n cron/minute >> /dev/null 2>&1
0 * * * * cd /var/vhosts/camap/www/ && /usr/local/bin/neko index.n cron/hour >> /dev/null 2>&1
15 0 * * * cd /var/vhosts/camap/www/ && /usr/local/bin/neko index.n cron/daily >> /dev/null 2>&1
```

Chaque tâche est wrappée dans un `TransactionWrappedTask()` afin d'éxécuter chaque tâche dans une [transaction](https://dev.mysql.com/doc/refman/8.0/en/glossary.html#glos_transaction) séparée, ainsi, si une tâche échoue, ça n'affectera pas le déroulement des autres tâches.

## En Ts

En Node JS, les crons sont gérés directement par Node.

Le [framework Nest propose des décorateurs](https://docs.nestjs.com/techniques/task-scheduling) pour transformer des méthodes de services en crons :

```TS
  @Cron(CronExpression.EVERY_MINUTE)
  async sendEmailsFromBuffer() {
    ...
  }
```

Les crons Haxe (`cron/minute`, `cron/hour`, `cron/daily`) sont appelés en HTTP par le `CrontabService` d'api-core, uniquement sur l'instance qui a la variable d'environnement `HX_TRIGGER_CRONS`. Le cron horaire est appelé par `DefaultOrdersCron`, juste après les commandes par défaut (voir ci-dessous).

## Commandes par défaut des contrats variables

Module `api-core/src/default-orders` (anciennement la tâche `'Default automated orders for CSA variable contracts'` de `Cron.hx`).

### Déclenchement

`DefaultOrdersCron.hourly()` s'exécute toutes les heures (si `HX_TRIGGER_CRONS` est défini) :

1. `DefaultOrdersService.run()` applique les commandes par défaut ;
2. puis le cron horaire de camap-hx est appelé, même si l'étape 1 a échoué.

L'ordre est important : le cron horaire de camap-hx envoie les récapitulatifs de notifications (`NotificationMail`) et la liste des commandes aux producteurs à la fermeture des commandes, qui doivent inclure les commandes par défaut.

Un verrou MySQL nommé (`GET_LOCK('camap_default_orders')`) empêche deux exécutions simultanées, même avec plusieurs instances de l'API.

### Règles

Sont traitées les distributions des catalogues avec un minimum de commande par distribution (`Catalog.distribMinOrdersTotal > 0`) dont la date de fermeture des commandes est dans l'heure écoulée, en heure de Paris (à 10h05 : de 9h00 inclus à 10h00 exclu).

Pour chaque souscription active à la date de la distribution, sans commande pour cette distribution et qui ne l'a pas déclarée comme absence (dans la limite de `Catalog.absentDistribsMaxNb`, comme en Haxe), dans l'ordre de création des souscriptions :

- si le producteur est désactivé, rien n'est commandé pour la distribution et le coordinateur est prévenu ;
- si la commande par défaut est vide (absente, `[]` ou quantités à 0), la commande de la distribution précédente est reproduite : celle de la distribution la plus proche **avant** la distribution traitée (en date de distribution) où la souscription a commandé (quantité > 0), les quantités d'un même produit étant cumulées. Un produit pesé est reproduit en nombre de pièces : un produit multi-pesée ayant une ligne par pièce, chaque ligne compte pour 1 quel que soit son poids (un poulet pesé 1,0434 redevient 1 poulet) ; pour un autre produit à prix variable (hors vrac), le nombre de pièces commandées n'est plus connu après la pesée : la quantité pesée est arrondie à l'entier, au minimum 1. La commande reproduite n'est pas enregistrée comme commande par défaut. S'il n'y a pas de commande précédente, rien n'est commandé et le coordinateur est prévenu. Le parcours de souscription impose une commande à la première distribution (voir [Commande à la première distribution](subscriptions.md#commande-à-la-première-distribution)) ;
- chaque produit de `Subscription.defaultOrders` (quantité > 0), ou de la commande reproduite, est commandé via `UserOrdersService.createSubscriptionOrder()` ; un produit supprimé ou d'un autre catalogue est ignoré ; un produit désactivé est commandé quand même et le coordinateur est prévenu ;
- si le catalogue gère les stocks (`CatalogFlags.StockManagement`) et que le stock disponible (`ProductStockService`) ne suffit pas, la quantité disponible est commandée (commande partielle, arrondie à l'unité inférieure pour les produits vendus à l'unité) ; un produit épuisé n'est pas commandé ;
- l'opération « Total Commandes » de la souscription (débit) et le solde de l'adhérent sont mis à jour (`CsaSubscriptionsService.createOrUpdateTotalOperation()`) ;
- des notifications sont enregistrées dans `NotificationMail`, envoyées par camap-hx dans les récapitulatifs horaires (gabarits `mails/src/notification-defaultOrder*.twig`) :

| Situation | Destinataire | Récapitulatif | Sujet (clé unique dans le récapitulatif) |
| --- | --- | --- | --- |
| Commande par défaut (ou commande précédente reproduite, en le précisant) appliquée, éventuellement ajustée faute de stock | adhérent | `HOURLY` | `DEFAULT_ORDER(catalogId)` |
| Commande à vérifier : ajustée faute de stock ou contenant des produits désactivés (avec une alerte si le total est sous le minimum par distribution, la commande étant tout de même passée) | coordinateur du catalogue | `COORDINATOR_HOURLY` | `DEFAULT_ORDER_CHECK(subscriptionId,distributionId)` |
| Commande par défaut vide et pas de commande précédente : aucune commande possible | coordinateur du catalogue | `COORDINATOR_HOURLY` | `DEFAULT_ORDER_EMPTY(subscriptionId,distributionId)` |
| Producteur désactivé : aucune commande, liste des adhérents concernés | coordinateur du catalogue | `COORDINATOR_HOURLY` | `DEFAULT_ORDER_VENDOR_DISABLED(distributionId)` |

Chaque souscription est traitée dans sa propre transaction : en cas d'erreur, rien n'est enregistré pour elle, l'erreur est inscrite dans la table `Error` (`url` = `default-orders`) et les souscriptions suivantes sont traitées.

### Lancer le traitement à la demande

Pour une recette, un super-administrateur peut lancer le traitement avec une date simulée, si la variable d'environnement de l'API `DEFAULT_ORDERS_RUN_ENDPOINT` vaut `true` (sinon la route répond 404 à tous). Elle est à activer au besoin sur camapdev ou Minikube, **jamais en production** : une date passée appliquerait les commandes par défaut de distributions déjà closes.

```
POST https://<hôte de l'API>/default-orders/run?now=2026-12-20T10:05:00%2B01:00
```

Seules les commandes par défaut sont appliquées ; pour envoyer les récapitulatifs, appeler ensuite le cron horaire de camap-hx (`/cron/hour`). La réponse résume le traitement (`DefaultOrdersRunSummary`).

## Vérification des soldes

`BalancesCheckCron.nightly()` (module `api-core/src/payments`) s'exécute chaque nuit à 3 h, uniquement sur l'instance qui a la variable `HX_TRIGGER_CRONS`. `BalancesCheckService.run()` corrige :

1. les opérations « Total Commandes » qui ne correspondent plus aux commandes, pour les catalogues **en cours** uniquement : les montants dus des catalogues terminés ne sont pas modifiés. Un écart d'un centime, dû aux arrondis, est ignoré ;
2. les soldes (`UserGroup.balance`) qui ne correspondent plus aux commandes et aux paiements, pour tous les groupes. C'est aussi ce qui retire du solde les catalogues dont les comptes viennent d'être [clos](payments.md#clôture-des-comptes-dun-catalogue).

Chaque correction est journalisée (`Fixed ...`), ainsi qu'un résumé (`Balances check: {"totals":0,"balances":0,"errors":0}`). C'est un filet de sécurité tant que camap-hx écrit des commandes et des opérations : des corrections répétées signalent un oubli de mise à jour dans le code.
