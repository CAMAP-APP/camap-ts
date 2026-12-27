import { MockedProvider, MockedResponse } from '@apollo/client/testing';
import { UnsettledCatalogsDocument } from '@gql';
import { cleanup, fireEvent, render } from '@testing-library/react';
import React from 'react';
import UnsettledCatalogs from './UnsettledCatalogs.module';

jest.mock('@utils/hooks/use-camap-translation', () => {
  const t = (key: string, options?: { amount?: string }) => (options?.amount ? `${key} ${options.amount}` : key);
  return { useCamapTranslation: () => ({ t }) };
});

const period = { startDate: '2025-01-01', endDate: '2025-12-31' };

const catalog = (id: number, name: string, balance: number) => ({
  __typename: 'UnsettledCatalog',
  id,
  name,
  vendorName: 'Ferme',
  ...period,
  balance,
  subscriptions: [
    {
      __typename: 'UnsettledCatalogSubscription',
      subscriptionId: id * 10,
      userId: id,
      user: { __typename: 'MassPaymentsMember', firstName: 'Zoé', lastName: `Zola${id}` },
      user2: null,
      balance,
    },
  ],
});

const catalogsMock = (unsettledCatalogs: ReturnType<typeof catalog>[]): MockedResponse => ({
  request: { query: UnsettledCatalogsDocument, variables: { groupId: 1 } },
  result: { data: { unsettledCatalogs } },
});

describe('UnsettledCatalogs', () => {
  afterEach(cleanup);

  const renderCatalogs = (mock: MockedResponse) =>
    render(
      <MockedProvider mocks={[mock]}>
        <UnsettledCatalogs groupId={1} />
      </MockedProvider>,
    );

  it('shows the total due, and the members of a catalog once opened', async () => {
    const view = renderCatalogs(catalogsMock([catalog(1, 'Pain', -30), catalog(2, 'Miel', -12.5)]));

    await view.findByText(/^total 42,50/);
    expect(view.queryByText('ZOLA2 Zoé')).toBeNull();
    fireEvent.click(view.getByText('Miel - Ferme'));

    const link = await view.findByText('ZOLA2 Zoé');
    expect(link.getAttribute('href')).toBe('/contractAdmin/subscriptions/payments/20');
    expect(view.getByText('massPayments').getAttribute('href')).toBe('/contractAdmin/subscriptions/massPayments/2');
    expect(view.queryByText('ZOLA1 Zoé')).toBeNull();
  });

  it('says when there is nothing to settle', async () => {
    const view = renderCatalogs(catalogsMock([]));
    await view.findByText('noCatalog');
  });
});
