import { MockedProvider } from '@apollo/client/testing';
import { SubscriptionPaymentsDocument } from '@gql';
import { cleanup, fireEvent, render } from '@testing-library/react';
import React from 'react';
import SubscriptionPayments from './SubscriptionPayments.module';

jest.mock('@utils/hooks/use-camap-translation', () => {
  const t = (key: string, options?: { amount?: string; subscriptionId?: string }) =>
    [key, options?.amount ?? options?.subscriptionId].filter(Boolean).join(' ');
  return { useCamapTranslation: () => ({ t }) };
});

const share = (userId: number, lastName: string, ordersTotal: number, paid: number, canTransferBalance = false) => ({
  __typename: 'SubscriptionPaymentsShare',
  userId,
  user: { __typename: 'MassPaymentsMember', firstName: 'Zoé', lastName },
  ordersTotal,
  balance: paid - ordersTotal,
  canTransferBalance,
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
    const view = renderPage([share(1, 'Zola', 60, 60), share(2, 'Adam', 40, 0, true)], 'abc');

    await view.findByText('splitHelp');
    expect(view.getByText('chèque Zola')).toBeTruthy();
    expect(view.getByText(/^balance 0,00/)).toBeTruthy();
    expect(view.getByText(/^balance -40,00/)).toBeTruthy();
    expect(view.getAllByText('insert').map((link) => link.getAttribute('href'))).toEqual([
      '/contractAdmin/subscriptions/insertPayment/5/1',
      '/contractAdmin/subscriptions/insertPayment/5/2',
    ]);
    // seulement pour le membre qui a une autre souscription du même producteur
    expect(view.getByText('transfer').getAttribute('href')).toBe('/contractAdmin/subscriptions/balanceTransfer/5/2');
    expect(view.getByText('back').getAttribute('href')).toBe('/contractAdmin/subscriptions/7');
  });

  it('asks for a confirmation before deleting a payment', async () => {
    const view = renderPage([share(1, 'Zola', 60, 60)], 'abc');

    fireEvent.click(await view.findByText('delete'));
    expect(view.getByText('edit').getAttribute('href')).toBe('/transaction/edit/100');
    await view.findByText('deleteConfirm');
  });

  it('does not let edit a balance transfer, and warns that its other half is not deleted', async () => {
    for (const direction of ['sur', 'de']) {
      const transfer = share(1, 'Zola', 60, 60);
      transfer.payments[0].label = `Transfert du solde ${direction} la souscription #382333 de Pain - copie`;
      const view = renderPage([transfer], 'abc');

      fireEvent.click(await view.findByText('delete'));
      expect(view.queryByText('edit')).toBeNull();
      await view.findByText('deleteTransferConfirm 382333');
      expect(view.queryByText('deleteConfirm')).toBeNull();
      cleanup();
    }
  });

  it('is read-only for a member', async () => {
    const view = renderPage([share(1, 'Zola', 60, 60)]);

    await view.findByText('chèque Zola');
    for (const text of ['splitHelp', 'insert', 'transfer', 'edit', 'delete']) expect(view.queryByText(text)).toBeNull();
    expect(view.getByText('back').getAttribute('href')).toBe('/history');
  });

  describe('back button', () => {
    let referrer: jest.SpyInstance;
    beforeEach(() => {
      sessionStorage.clear();
      referrer = jest.spyOn(document, 'referrer', 'get');
    });
    afterEach(() => referrer.mockRestore());

    const getBackUrl = async (path: string, token?: string, origin = window.location.origin) => {
      referrer.mockReturnValue(`${origin}${path}`);
      const view = renderPage([share(1, 'Zola', 60, 60)], token);
      const url = (await view.findByText('back')).getAttribute('href');
      cleanup();
      return url;
    };

    it('goes back to the page the user comes from', async () => {
      for (const page of ['/history?endedPage=2', '/member/view/12', '/member/view/12?endedPage=2&endedAll=1', '/contractAdmin/unsettled', '/subscriptions/contract/7', '/subscriptions/contract/7/5']) {
        expect(await getBackUrl(page, 'abc')).toBe(page);
        expect(await getBackUrl(page)).toBe(page);
      }
    });

    it('goes back to the default page otherwise', async () => {
      expect(await getBackUrl('/home')).toBe('/history');
      expect(await getBackUrl('/home', 'abc')).toBe('/contractAdmin/subscriptions/7');
      expect(await getBackUrl('/member/view/12', undefined, 'https://example.org')).toBe('/history');
    });

    it('remembers the page while payments are recorded, until the user comes from elsewhere', async () => {
      await getBackUrl('/member/view/12', 'abc');
      expect(await getBackUrl('/contractAdmin/subscriptions/insertPayment/5/1', 'abc')).toBe('/member/view/12');
      expect(await getBackUrl('/transaction/edit/100', 'abc')).toBe('/member/view/12');
      expect(await getBackUrl('/contractAdmin/subscriptions/7', 'abc')).toBe('/contractAdmin/subscriptions/7');
      expect(await getBackUrl('/contractAdmin/subscriptions/insertPayment/5/1', 'abc')).toBe('/contractAdmin/subscriptions/7');
    });
  });
});
