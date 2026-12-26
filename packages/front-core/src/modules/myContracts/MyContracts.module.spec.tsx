import { MockedProvider, MockedResponse } from '@apollo/client/testing';
import { MemberUnsettledSubscriptionsDocument, MyContractsDocument } from '@gql';
import { cleanup, render } from '@testing-library/react';
import React from 'react';
import MyContracts from './MyContracts.module';

jest.mock('@utils/hooks/use-camap-translation', () => {
  const t = (key: string) => key;
  return { useCamapTranslation: () => ({ t }) };
});

const member = (lastName: string) => ({ __typename: 'MassPaymentsMember', firstName: 'Zoé', lastName });

const contract = (id: number, catalogName: string, changes = {}) => ({
  __typename: 'MyContract',
  id,
  catalogId: id * 10,
  catalogName,
  vendorName: 'Ferme',
  isConstantOrders: false,
  contractPdfEnabled: false,
  startDate: '2026-01-01',
  endDate: '2026-12-31',
  isEnded: false,
  isHolder: true,
  user: member('Zola'),
  user2: null,
  balance: 0,
  ...changes,
});

const renderPage = (
  contracts: ReturnType<typeof contract>[],
  membership: { isValid: boolean; periodName: string } | null = null,
) => {
  const mocks: MockedResponse[] = [
    {
      request: { query: MyContractsDocument, variables: { groupId: 1 } },
      result: {
        data: {
          myContracts: {
            __typename: 'MyContracts',
            userId: 2,
            balance: -42.5,
            membership: membership && { __typename: 'MyContractsMembership', ...membership },
            contracts,
          },
        },
      },
    },
    {
      request: { query: MemberUnsettledSubscriptionsDocument, variables: { groupId: 1, userId: 2 } },
      result: { data: { memberUnsettledSubscriptions: [] } },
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

  it('shows the balance and a link to the details of each contract, and the archived ones apart', async () => {
    const view = renderPage([contract(1, 'Pain', { balance: -12.5 }), contract(2, 'Miel', { isEnded: true })]);

    await view.findByText('Pain - Ferme');
    expect(view.getByText(/-12,50/)).toBeTruthy();
    expect(view.getByText(/-42,50/)).toBeTruthy();
    expect(view.getAllByText('details').map((link) => link.getAttribute('href'))).toEqual(['/subscriptions/contract/10']);
    expect(view.getByText('payments').getAttribute('href')).toBe('/history/subscriptionPayments/2');
    expect(view.queryByText('membership')).toBeNull();
  });

  it('gives direct links to the second member, who has no details page', async () => {
    const view = renderPage([contract(1, 'Pain', { isHolder: false, user2: member('Adam') })]);

    await view.findByText('alternated');
    expect(view.queryByText('details')).toBeNull();
    expect(view.getByText('orders').getAttribute('href')).toBe('/history/subscriptionOrders/1');
    expect(view.getByText('payments').getAttribute('href')).toBe('/history/subscriptionPayments/1');
  });

  it('shows the membership, and says when there is no contract', async () => {
    const view = renderPage([], { isValid: false, periodName: '2026' });

    await view.findByText('noContract');
    expect(view.getByText('membershipToRenew')).toBeTruthy();
    expect(view.queryByText('archivedTitle')).toBeNull();
  });
});
