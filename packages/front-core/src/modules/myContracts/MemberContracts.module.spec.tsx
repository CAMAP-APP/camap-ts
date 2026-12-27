import { MockedProvider } from '@apollo/client/testing';
import { MemberContractsDocument } from '@gql';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { reloadPage } from '@utils/url';
import React from 'react';
import MemberContracts from './MemberContracts.module';

jest.mock('@utils/hooks/use-camap-translation', () => {
  const t = (key: string) => key;
  return { useCamapTranslation: () => ({ t }) };
});

jest.mock('@utils/url', () => ({ reloadPage: jest.fn() }));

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
  canMoveAbsences: false,
});

type Contracts = ReturnType<typeof contract>[];

const renderContracts = (memberContracts: Contracts, refetchedContracts = memberContracts) => {
  const getMock = (contracts: Contracts) => ({
    request: { query: MemberContractsDocument, variables: { groupId: 1, userId: 2 } },
    result: jest.fn(() => ({ data: { memberContracts: contracts } })),
  });
  const mocks = [getMock(memberContracts), getMock(refetchedContracts)];
  const view = render(
    <MockedProvider mocks={mocks}>
      <MemberContracts groupId={1} userId={2} />
    </MockedProvider>,
  );
  return { ...view, refetched: mocks[1].result };
};

describe('MemberContracts', () => {
  afterEach(() => {
    cleanup();
    jest.clearAllMocks();
  });

  it('opens the details of the clicked contract in a dialog', async () => {
    const view = renderContracts([contract(1, 'Pain'), contract(2, 'Miel')]);

    fireEvent.click(await view.findByText('Miel'));
    await view.findByText('subscription 2');
    expect(view.queryByText('subscription 1')).toBeNull();
  });

  it('reloads the page when a balance has changed in the dialog, to update the global balance', async () => {
    const view = renderContracts([contract(1, 'Pain')], [{ ...contract(1, 'Pain'), balance: 12 }]);
    fireEvent.click(await view.findByText('Pain'));
    fireEvent.click(await view.findByText('close'));
    await waitFor(() => expect(reloadPage).toHaveBeenCalledTimes(1));
  });

  it('does not reload the page when nothing has changed', async () => {
    const view = renderContracts([contract(1, 'Pain')]);
    fireEvent.click(await view.findByText('Pain'));
    fireEvent.click(await view.findByText('close'));
    await waitFor(() => expect(view.refetched).toHaveBeenCalled());
    await waitFor(() => expect(view.queryByText('subscription 1')).toBeNull());
    expect(reloadPage).not.toHaveBeenCalled();
  });

  it('keeps the details label for the managers, even with absences to move', async () => {
    const view = renderContracts([{ ...contract(1, 'Pain'), canMoveAbsences: true }]);
    await view.findByText('details');
    expect(view.queryByText('absences')).toBeNull();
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
