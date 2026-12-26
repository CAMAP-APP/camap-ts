import { MockedProvider } from '@apollo/client/testing';
import { EndedContractsDocument } from '@gql';
import { cleanup, fireEvent, render } from '@testing-library/react';
import React from 'react';
import EndedContracts from './EndedContracts';

jest.mock('@utils/hooks/use-camap-translation', () => {
  const t = (key: string) => key;
  return { useCamapTranslation: () => ({ t }) };
});

jest.mock('../csaCatalog/CsaCatalogSubscription.module', () => ({
  __esModule: true,
  default: ({ subscriptionId }: { subscriptionId: number }) => <p>subscription {subscriptionId}</p>,
}));

const contract = (id: number, catalogName: string) => ({
  __typename: 'MyContract',
  id,
  catalogId: id * 10,
  catalogName,
  vendorName: 'Ferme',
  vendorImage: null,
  isConstantOrders: false,
  contractPdfEnabled: false,
  startDate: '2024-01-01',
  endDate: '2024-12-31',
  isHolder: true,
  isSplit: false,
  user: { __typename: 'MassPaymentsMember', firstName: 'Zoé', lastName: 'Zola' },
  user2: null,
  balance: 0,
});

const pageMock = (page: number, total: number, contracts: ReturnType<typeof contract>[]) => ({
  request: { query: EndedContractsDocument, variables: { groupId: 1, userId: 2, page } },
  result: jest.fn(() => ({
    data: { endedContracts: { __typename: 'EndedContracts', total, pageSize: 1, contracts } },
  })),
});

const renderEnded = (mocks: ReturnType<typeof pageMock>[], isOwnPage = false) =>
  render(
    <MockedProvider mocks={mocks}>
      <EndedContracts groupId={1} userId={2} isOwnPage={isOwnPage} />
    </MockedProvider>,
  );

describe('EndedContracts', () => {
  afterEach(cleanup);

  it('loads the first page once opened, then the next one', async () => {
    const mocks = [pageMock(0, 2, [contract(1, 'Pain')]), pageMock(1, 2, [contract(2, 'Miel')])];
    const view = renderEnded(mocks, true);
    expect(view.queryByRole('table')).toBeNull();
    expect(mocks[0].result).not.toHaveBeenCalled();

    fireEvent.click(view.getByText('endedTitle'));
    await view.findByText('Pain - Ferme');
    expect(view.getByText('payments').getAttribute('href')).toBe('/history/subscriptionPayments/1');

    fireEvent.click(view.getByLabelText('nextPage'));
    fireEvent.click(await view.findByText('Miel - Ferme'));
    expect(view.queryByText('Pain - Ferme')).toBeNull();
    await view.findByText('subscription 2');
  });

  it('has no pagination for a single page, nor link to the payments for the managers', async () => {
    const view = renderEnded([pageMock(0, 1, [contract(1, 'Pain')])]);
    fireEvent.click(view.getByText('endedTitle'));
    await view.findByText('Pain - Ferme');
    expect(view.queryByLabelText('nextPage')).toBeNull();
    expect(view.queryByText('payments')).toBeNull();
  });

  it('says when there is no ended contract', async () => {
    const view = renderEnded([pageMock(0, 0, [])]);
    fireEvent.click(view.getByText('endedTitle'));
    await view.findByText('noEndedContract');
  });
});
