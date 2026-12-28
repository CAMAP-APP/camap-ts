import { MockedProvider, MockedResponse } from '@apollo/client/testing';
import { MyContractsDocument } from '@gql';
import { cleanup, render } from '@testing-library/react';
import React from 'react';
import MyContracts from './MyContracts.module';

jest.mock('@utils/hooks/use-camap-translation', () => {
  const t = (key: string) => key;
  return { useCamapTranslation: () => ({ t, tAccount: t }) };
});

const member = (lastName: string) => ({ __typename: 'MassPaymentsMember', firstName: 'Zoé', lastName });

const contract = (id: number, catalogName: string, changes = {}) => ({
  __typename: 'MyContract',
  id,
  catalogId: id * 10,
  catalogName,
  vendorName: 'Ferme',
  vendorImage: null,
  isConstantOrders: false,
  contractPdfEnabled: false,
  startDate: '2026-01-01',
  endDate: '2026-12-31',
  canManagePayments: false,
  isHolder: true,
  isSplit: false,
  user: member('Zola'),
  user2: null,
  balance: 0,
  paymentsClosed: false,
  canMoveAbsences: false,
  ...changes,
});

const right = (name: string, catalogId: number | null = null, catalogName: string | null = null) => ({
  __typename: 'MyContractsRight',
  right: name,
  catalogId,
  catalogName,
});

const renderPage = (
  contracts: ReturnType<typeof contract>[],
  membership: { isValid: boolean; periodName: string } | null = null,
  rights: ReturnType<typeof right>[] = [],
) => {
  const mocks: MockedResponse[] = [
    {
      request: { query: MyContractsDocument, variables: { groupId: 1 } },
      result: {
        data: {
          me: {
            __typename: 'User',
            id: 2,
            notifications: {
              __typename: 'UserNotifications',
              hasEmailNotif4h: false,
              hasEmailNotif24h: true,
              hasEmailNotifOuverture: false,
            },
          },
          myContracts: {
            __typename: 'MyContracts',
            userId: 2,
            balance: -42.5,
            membership: membership && { __typename: 'MyContractsMembership', ...membership },
            rights,
            contracts,
          },
        },
      },
    },
  ];
  return render(
    <MockedProvider mocks={mocks}>
      <MyContracts groupId={1} />
    </MockedProvider>,
  );
};

describe('MyContracts', () => {
  afterEach(cleanup);

  it('shows the balance and a link to the details of each contract', async () => {
    const view = renderPage([contract(1, 'Pain', { balance: -12.5 })]);

    await view.findByText('Pain');
    expect(view.getByText(/-12,50/)).toBeTruthy();
    expect(view.getByText(/-42,50/)).toBeTruthy();
    expect(view.getByText('Pain').closest('a')?.getAttribute('href')).toBe('/subscriptions/contract/10');
    expect(view.queryByText('membership')).toBeNull();
  });

  it('announces the absences only when the member can move one', async () => {
    const view = renderPage([contract(1, 'Pain', { canMoveAbsences: true }), contract(2, 'Miel')]);

    await view.findByText('Miel');
    expect(view.getAllByText('absences').map((text) => text.closest('a')?.getAttribute('href'))).toEqual(['/subscriptions/contract/10#absences']);
    expect(view.queryByText('details')).toBeNull();
  });

  it('opens the details of the subscription for the second member too', async () => {
    const view = renderPage([contract(1, 'Pain', { isHolder: false, user2: member('Adam') })]);

    await view.findByText('alternatedWith');
    expect(view.getByText('Pain').closest('a')?.getAttribute('href')).toBe('/subscriptions/contract/10/1');
  });

  it('says that the balance is the one of the member when the payments are shared', async () => {
    const view = renderPage([contract(1, 'Pain', { isSplit: true, user2: member('Adam') }), contract(2, 'Miel')]);

    await view.findByText(/shareBalance/);
    expect(view.getAllByText(/shareBalance/)).toHaveLength(1);
  });

  it('shows the membership, and says when there is no contract', async () => {
    const view = renderPage([], { isValid: false, periodName: '2026' });

    await view.findByText('noContract');
    expect(view.getByText('membershipToRenew')).toBeTruthy();
  });

  it('sums up the notifications, and has no rights block for a member without any right', async () => {
    const view = renderPage([]);

    const notification = await view.findByText('hasEmailNotif24h');
    expect(notification.closest('li')?.querySelector('title')?.textContent).toBe('notificationOn');
    expect(view.getAllByTitle('notificationOff')).toHaveLength(2);
    expect(view.queryByText('rights.title')).toBeNull();
  });

  it('lists the rights of the member', async () => {
    const view = renderPage([], null, [
      right('Membership'),
      right('ContractAdmin'),
      right('ContractAdmin', 5, 'Pain'),
      right('ContractAdmin', 6),
    ]);

    await view.findByText('rights.title');
    for (const key of ['Membership', 'allCatalogs', 'catalog', 'deletedCatalog']) {
      expect(view.getByText(`rights.${key}`)).toBeTruthy();
    }
  });
});
