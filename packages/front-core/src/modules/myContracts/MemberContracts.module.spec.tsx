import { MockedProvider } from '@apollo/client/testing';
import { MemberContractsDocument } from '@gql';
import { cleanup, fireEvent, render } from '@testing-library/react';
import React from 'react';
import MemberContracts from './MemberContracts.module';

jest.mock('@utils/hooks/use-camap-translation', () => {
  const t = (key: string) => key;
  return { useCamapTranslation: () => ({ t }) };
});

jest.mock('../csaCatalog/CsaCatalogSubscription.module', () => ({
  __esModule: true,
  default: ({ subscriptionId }: { subscriptionId: number }) => <p>subscription {subscriptionId}</p>,
}));

const contract = (id: number, catalogName: string, isSplit = false) => ({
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
  isSplit,
  user: { __typename: 'MassPaymentsMember', firstName: 'Zoé', lastName: 'Zola' },
  user2: null,
  balance: 0,
  paymentsClosed: false,
});

const renderContracts = (memberContracts: ReturnType<typeof contract>[]) => {
  const mock = {
    request: { query: MemberContractsDocument, variables: { groupId: 1, userId: 2 } },
    result: { data: { memberContracts } },
  };
  return render(
    <MockedProvider mocks={[mock, mock]}>
      <MemberContracts groupId={1} userId={2} />
    </MockedProvider>,
  );
};

describe('MemberContracts', () => {
  afterEach(cleanup);

  it('opens the details of the clicked contract in a dialog', async () => {
    const view = renderContracts([contract(1, 'Pain'), contract(2, 'Miel')]);

    fireEvent.click(await view.findByText('Miel'));
    await view.findByText('subscription 2');
    expect(view.queryByText('subscription 1')).toBeNull();
  });

  it('gives the share of the member when the payments are shared', async () => {
    const view = renderContracts([contract(1, 'Pain', true)]);
    await view.findByText('memberShareBalance');
  });

  it('says when there is no contract', async () => {
    const view = renderContracts([]);
    await view.findByText('noContract');
  });
});
