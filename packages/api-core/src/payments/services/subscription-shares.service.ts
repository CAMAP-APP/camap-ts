import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { roundPrice } from 'camap-common';
import { Repository } from 'typeorm';
import { CsaSubscriptionEntity } from '../../groups/entities/csa-subscription.entity';
import { OperationType } from '../OperationType';

/** Part d'un membre dans une souscription */
export interface SubscriptionShare {
  userId: number;
  ordersTotal: number;
  paymentsTotal: number;
  /** Paiements moins commandes : négatif s'il reste une somme à payer */
  balance: number;
}

/** Commandes d'un produit, quantités dans l'unité de commande */
export interface ProductOrdersTotal {
  productId: number;
  quantity: number;
  /** Part de `quantity` dans les distributions données */
  distributedQuantity: number;
  ordersTotal: number;
  subscriptionsCount: number;
  distributionsCount: number;
}

const newShare = (userId: number): SubscriptionShare => ({ userId, ordersTotal: 0, paymentsTotal: 0, balance: 0 });

interface MemberTotal {
  subscriptionId: number;
  /** Une chaîne : le pilote rend ainsi les entiers calculés par la base (BIGINT) */
  payerId: string;
  total: number;
}

/** Même arrondi que roundPrice() : le ROUND() de MySQL traite autrement les demi-centimes des nombres flottants */
const sqlRoundPrice = (expression: string): string => `(FLOOR((${expression}) * 100 + 0.5) / 100)`;

/** Même calcul que computeUserOrderAmount() */
const ORDER_AMOUNT = sqlRoundPrice(
  `${sqlRoundPrice('uo.quantity * uo.productPrice')} * (1 + IFNULL(uo.feesRate, 0) / 100)`,
);

/**
 * Le panier revient au second membre : même règle que UserOrder.getWhosTurn() de camap-hx.
 * Une distribution sur deux du catalogue, sauf si l'alternance est inversée pour la distribution
 * (invertTurns, après un report) ou pour la commande (OrderFlags.InvertSharedOrder, bit 0).
 */
const IS_SECOND_MEMBER_TURN = `(
  d.id IS NOT NULL AND
  ((SELECT COUNT(*) FROM Distribution d2
    WHERE d2.catalogId = c.id AND d2.date >= c.startDate AND d2.date <= d.date) % 2 = 0) <> (d.invertTurns = 1) <> ((uo.flags & 1) = 1)
)`;

/**
 * Ce que chaque membre doit et a payé pour une souscription.
 * - Souscription partagée (`splitPayments`) : chacun doit les paniers qui lui reviennent, ses paiements sont à son nom.
 * - Autres souscriptions : le titulaire porte tout, même si elle est alternée.
 */
@Injectable()
export class SubscriptionSharesService {
  constructor(
    @InjectRepository(CsaSubscriptionEntity)
    private readonly subscriptionsRepo: Repository<CsaSubscriptionEntity>,
  ) {}

  /** Montant des commandes par distribution, puis par souscription. `distributionId` : pour cette distribution seulement */
  async getOrdersTotals(subscriptionIds: number[], distributionId?: number): Promise<Map<number, Map<number, number>>> {
    if (subscriptionIds.length === 0) return new Map();
    const rows: { distributionId: number; subscriptionId: number; total: number }[] = await this.subscriptionsRepo.query(
      `SELECT uo.distributionId, uo.subscriptionId, SUM(${ORDER_AMOUNT}) AS total
      FROM UserOrder uo
      WHERE uo.subscriptionId IN (?) AND uo.quantity > 0${distributionId === undefined ? '' : ' AND uo.distributionId = ?'}
      GROUP BY uo.distributionId, uo.subscriptionId`,
      distributionId === undefined ? [subscriptionIds] : [subscriptionIds, distributionId],
    );
    const totals = new Map<number, Map<number, number>>();
    rows.forEach(({ distributionId, subscriptionId, total }) => {
      const bySubscription = totals.get(distributionId) ?? new Map<number, number>();
      totals.set(distributionId, bySubscription.set(subscriptionId, roundPrice(total)));
    });
    return totals;
  }

  /** Commandes par produit. `distributedIds` : distributions passées, pour `distributedQuantity` */
  async getProductsTotals(
    subscriptionIds: number[],
    distributedIds: number[],
  ): Promise<Map<number, ProductOrdersTotal>> {
    if (subscriptionIds.length === 0) return new Map();
    // le pilote rend les COUNT en chaînes (BIGINT)
    const rows: (Omit<ProductOrdersTotal, 'subscriptionsCount' | 'distributionsCount'> & {
      subscriptionsCount: string;
      distributionsCount: string;
    })[] = await this.subscriptionsRepo.query(
      `SELECT uo.productId, SUM(uo.quantity) AS quantity,
        SUM(IF(uo.distributionId IN (?), uo.quantity, 0)) AS distributedQuantity,
        SUM(${ORDER_AMOUNT}) AS ordersTotal,
        COUNT(DISTINCT uo.subscriptionId) AS subscriptionsCount,
        COUNT(DISTINCT uo.distributionId) AS distributionsCount
      FROM UserOrder uo
      WHERE uo.subscriptionId IN (?) AND uo.quantity > 0
      GROUP BY uo.productId`,
      // IN () est refusé par MySQL
      [distributedIds.length ? distributedIds : [0], subscriptionIds],
    );
    return new Map(
      rows.map((row) => [
        row.productId,
        {
          ...row,
          ordersTotal: roundPrice(row.ordersTotal),
          subscriptionsCount: Number(row.subscriptionsCount),
          distributionsCount: Number(row.distributionsCount),
        },
      ]),
    );
  }

  /**
   * Parts par souscription : le titulaire en premier, puis les autres membres si elle est partagée. Les montants sont additionnés par la base :
   * un groupe peut avoir des centaines de milliers de commandes.
   */
  async getShares(subscriptionIds: number[]): Promise<Map<number, SubscriptionShare[]>> {
    if (subscriptionIds.length === 0) return new Map();

    const subscriptions: { id: number; userId: number; userId2: number | null; splitPayments: number }[] = await this.subscriptionsRepo.query(
      'SELECT id, userId, userId2, splitPayments FROM Subscription WHERE id IN (?)',
      [subscriptionIds],
    );
    const orders: MemberTotal[] = await this.subscriptionsRepo.query(
      `SELECT uo.subscriptionId,
        IF(s.splitPayments = 1 AND uo.userId2 IS NOT NULL AND ${IS_SECOND_MEMBER_TURN}, uo.userId2, s.userId) AS payerId,
        SUM(${ORDER_AMOUNT}) AS total
      FROM UserOrder uo
      INNER JOIN Subscription s ON s.id = uo.subscriptionId
      INNER JOIN Catalog c ON c.id = s.catalogId
      LEFT JOIN Distribution d ON d.id = uo.distributionId
      WHERE uo.subscriptionId IN (?) AND uo.quantity > 0
      GROUP BY uo.subscriptionId, payerId`,
      [subscriptionIds],
    );
    const payments: MemberTotal[] = await this.subscriptionsRepo.query(
      `SELECT o.subscriptionId, IF(s.splitPayments = 1, o.userId, s.userId) AS payerId, SUM(o.amount) AS total
      FROM Operation o
      INNER JOIN Subscription s ON s.id = o.subscriptionId
      WHERE o.subscriptionId IN (?) AND o.type = ?
      GROUP BY o.subscriptionId, payerId`,
      [subscriptionIds, OperationType.Payment],
    );

    const shares = new Map<number, SubscriptionShare[]>(
      subscriptions.map(({ id, userId, userId2, splitPayments }) => [
        id,
        [userId, ...(splitPayments && userId2 !== null ? [userId2] : [])].map(newShare),
      ]),
    );
    const getShare = ({ subscriptionId, payerId }: MemberTotal): SubscriptionShare => {
      const memberId = Number(payerId);
      const subscriptionShares = shares.get(subscriptionId) ?? [];
      const existing = subscriptionShares.find(({ userId }) => userId === memberId);
      if (existing) return existing;
      const share = newShare(memberId);
      shares.set(subscriptionId, [...subscriptionShares, share]);
      return share;
    };
    orders.forEach((row) => (getShare(row).ordersTotal = roundPrice(row.total)));
    payments.forEach((row) => (getShare(row).paymentsTotal = roundPrice(row.total)));
    shares.forEach((subscriptionShares) =>
      subscriptionShares.forEach((share) => (share.balance = roundPrice(share.paymentsTotal - share.ordersTotal))),
    );
    return shares;
  }
}
