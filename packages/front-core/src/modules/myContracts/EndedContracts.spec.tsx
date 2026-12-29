import { MockedProvider } from '@apollo/client/testing';
import { EndedContractsDocument } from '@gql';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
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

const contract = (id: number, catalogName: string, canManagePayments = false) => ({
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
  canManagePayments,
  isHolder: true,
  isSplit: false,
  user: { __typename: 'MassPaymentsMember', firstName: 'Zoé', lastName: 'Zola' },
  user2: null,
  balance: 0,
  paymentsClosed: false,
  canMoveAbsences: false,
});

const pageMock = (page: number, total: number, contracts: ReturnType<typeof contract>[], onlyUnbalanced = true) => ({
  request: { query: EndedContractsDocument, variables: { groupId: 1, userId: 2, page, onlyUnbalanced } },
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
  const scrollIntoView = jest.fn();
  beforeEach(() => {
    scrollIntoView.mockClear();
    window.HTMLElement.prototype.scrollIntoView = scrollIntoView;
  });
  afterEach(() => {
    cleanup();
    window.history.replaceState(null, '', '/');
  });

  it('loads the first page once opened, then the next one', async () => {
    const mocks = [pageMock(0, 2, [contract(1, 'Pain')]), pageMock(1, 2, [contract(2, 'Miel')])];
    const view = renderEnded(mocks, true);
    expect(mocks[0].result).not.toHaveBeenCalled();

    fireEvent.click(view.getByText('endedTitle'));
    await view.findByText('Pain');
    expect(view.getByText('period')).toBeTruthy();
    expect(view.queryByText('details')).toBeNull();
    expect(view.getByText('payments').getAttribute('href')).toBe('/history/subscriptionPayments/1');

    fireEvent.click(view.getByLabelText('nextPage'));
    fireEvent.click(await view.findByText('Miel'));
    expect(view.queryByText('Pain')).toBeNull();
    await view.findByText('subscription 2');
  });

  it('has no pagination for a single page, and links only to the payments the manager has access to', async () => {
    const view = renderEnded([pageMock(0, 1, [contract(1, 'Pain'), contract(2, 'Miel', true)])]);
    fireEvent.click(view.getByText('endedTitle'));
    await view.findByText('Pain');
    expect(view.queryByLabelText('nextPage')).toBeNull();
    const links = view.getAllByText('payments').map((link) => link.getAttribute('href'));
    expect(links).toEqual(['/contractAdmin/subscriptions/payments/2']);
  });

  it('shows the unbalanced contracts by default, and goes back to the first page when the filter is removed', async () => {
    const view = renderEnded([
      pageMock(0, 2, [contract(1, 'Pain')]),
      pageMock(1, 2, [contract(2, 'Miel')]),
      pageMock(0, 1, [contract(3, 'Cidre')], false),
    ]);
    fireEvent.click(view.getByText('endedTitle'));
    fireEvent.click(await view.findByLabelText('nextPage'));
    await view.findByText('Miel');

    fireEvent.click(view.getByLabelText('unbalanced'));
    await view.findByText('Cidre');
    expect(view.getByLabelText('allContracts')).toBeTruthy();
  });

  it('keeps in the address what is shown, and forgets it once closed', async () => {
    window.history.replaceState(null, '', '/member/view/2?tab=1');
    const view = renderEnded([
      pageMock(0, 2, [contract(1, 'Pain')]),
      pageMock(0, 2, [contract(1, 'Pain')], false),
      pageMock(1, 2, [contract(2, 'Miel')], false),
    ]);
    fireEvent.click(view.getByText('endedTitle'));
    fireEvent.click(await view.findByLabelText('unbalanced'));
    fireEvent.click(await view.findByLabelText('nextPage'));
    await view.findByText('Miel');
    expect(window.location.search).toBe('?tab=1&endedPage=2&endedAll=1');
    expect(scrollIntoView).not.toHaveBeenCalled();

    fireEvent.click(view.getByText('endedTitle'));
    expect(window.location.search).toBe('?tab=1');
  });

  it('shows again the same page, with the same filter, when the user comes back', async () => {
    window.history.replaceState(null, '', '/history?endedPage=2&endedAll=1');
    const view = renderEnded([pageMock(1, 2, [contract(2, 'Miel')], false), pageMock(0, 2, [contract(1, 'Pain')])]);
    await view.findByText('Miel');
    expect(view.getByLabelText('allContracts')).toBeTruthy();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);

    // repliée puis rouverte, la liste repart de son affichage par défaut
    fireEvent.click(view.getByText('endedTitle'));
    await waitFor(() => expect(view.queryByText('Miel')).toBeNull());
    fireEvent.click(view.getByText('endedTitle'));
    await view.findByText('Pain');
    expect(window.location.search).toBe('?endedPage=1');
  });

  it('shows the last page when the previous one does not exist anymore', async () => {
    window.history.replaceState(null, '', '/history?endedPage=2');
    const view = renderEnded([pageMock(1, 1, []), pageMock(0, 1, [contract(1, 'Pain')])]);
    await view.findByText('Pain');
    expect(window.location.search).toBe('?endedPage=1');
  });

  it('tells when the accounts of a contract are closed', async () => {
    const closed = { ...contract(1, 'Pain'), balance: -30, paymentsClosed: true };
    const view = renderEnded([pageMock(0, 1, [closed])]);
    fireEvent.click(view.getByText('endedTitle'));
    await view.findByText('paymentsClosed');
  });

  it('says when there is no ended contract', async () => {
    const view = renderEnded([pageMock(0, 0, []), pageMock(0, 0, [], false)]);
    fireEvent.click(view.getByText('endedTitle'));
    await view.findByText('noUnbalancedContract');
    fireEvent.click(view.getByLabelText('unbalanced'));
    await view.findByText('noEndedContract');
  });
});
