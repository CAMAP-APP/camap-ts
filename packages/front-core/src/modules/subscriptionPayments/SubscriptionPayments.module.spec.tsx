import { MockedProvider } from '@apollo/client/testing';
import { SubscriptionPaymentsDocument } from '@gql';
import { cleanup, fireEvent, render } from '@testing-library/react';
import React from 'react';
import SubscriptionPayments from './SubscriptionPayments.module';

jest.mock('@utils/hooks/use-camap-translation', () => {
  const t = (key: string, options?: { amount?: string }) => (options?.amount ? `${key} ${options.amount}` : key);
  return { useCamapTranslation: () => ({ t }) };
});

const share = (userId: number, lastName: string, ordersTotal: number, paid: number) => ({
  __typename: 'SubscriptionPaymentsShare',
  userId,
  user: { __typename: 'MassPaymentsMember', firstName: 'Zoé', lastName },
  ordersTotal,
  balance: paid - ordersTotal,
  payments: paid
    ? [
        {
          __typename: 'SubscriptionPayment',
          id: userId * 100,
          date: '2026-12-01',
          label: `chèque ${lastName}`,
          type: 'check',
          amount: paid,
        },
      ]
    : [],
});

const renderPage = (shares: ReturnType<typeof share>[], token?: string) =>
  render(
    <MockedProvider
      mocks={[
        {
          request: { query: SubscriptionPaymentsDocument, variables: { subscriptionId: 5 } },
          result: {
            data: {
              subscriptionPayments: {
                __typename: 'SubscriptionPayments',
                subscriptionId: 5,
                catalogId: 7,
                catalogName: 'Pain',
                vendorName: 'Ferme',
                isSplit: shares.length > 1,
                shares,
              },
            },
          },
        },
      ]}
    >
      <SubscriptionPayments subscriptionId={5} token={token} />
    </MockedProvider>,
  );

describe('SubscriptionPayments', () => {
  afterEach(cleanup);

  it('shows the share of each member, with the actions of the manager for each of them', async () => {
    const view = renderPage([share(1, 'Zola', 60, 60), share(2, 'Adam', 40, 0)], 'abc');

    await view.findByText('splitHelp');
    expect(view.getByText('chèque Zola')).toBeTruthy();
    expect(view.getByText(/^balance 0,00/)).toBeTruthy();
    expect(view.getByText(/^balance -40,00/)).toBeTruthy();
    expect(view.getAllByText('insert').map((link) => link.getAttribute('href'))).toEqual([
      '/contractAdmin/subscriptions/insertPayment/5/1',
      '/contractAdmin/subscriptions/insertPayment/5/2',
    ]);
    expect(view.getAllByText('transfer')[1].getAttribute('href')).toBe('/contractAdmin/subscriptions/balanceTransfer/5/2');
    expect(view.getByText('back').getAttribute('href')).toBe('/contractAdmin/subscriptions/7');
  });

  it('asks for a confirmation before deleting a payment', async () => {
    const view = renderPage([share(1, 'Zola', 60, 60)], 'abc');

    fireEvent.click(await view.findByText('delete'));
    await view.findByText('deleteConfirm');
  });

  it('is read-only for a member', async () => {
    const view = renderPage([share(1, 'Zola', 60, 60)]);

    await view.findByText('chèque Zola');
    for (const text of ['splitHelp', 'insert', 'transfer', 'edit', 'delete']) expect(view.queryByText(text)).toBeNull();
    expect(view.getByText('back').getAttribute('href')).toBe('/history');
  });

  it('goes back to the member sheet the manager comes from', async () => {
    const referrer = jest.spyOn(document, 'referrer', 'get');
    const getBackUrl = async (from: string) => {
      referrer.mockReturnValue(from);
      const view = renderPage([share(1, 'Zola', 60, 60)]);
      const url = (await view.findByText('back')).getAttribute('href');
      cleanup();
      return url;
    };

    expect(await getBackUrl(`${window.location.origin}/member/view/12`)).toBe('/member/view/12');
    expect(await getBackUrl(`${window.location.origin}/home`)).toBe('/history');
    expect(await getBackUrl('https://example.org/member/view/12')).toBe('/history');
    referrer.mockRestore();
  });
});
