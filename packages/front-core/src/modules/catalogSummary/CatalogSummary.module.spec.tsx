import { MockedProvider } from '@apollo/client/testing';
import { CatalogHomeVisibilityDocument, CatalogSummaryDocument, CatalogSummaryQuery } from '@gql';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { goTo } from '@utils/url';
import { GraphQLError } from 'graphql';
import React from 'react';
import CatalogSummary from './CatalogSummary.module';

jest.mock('@utils/hooks/use-camap-translation', () => {
  const t = (key: string, options?: Record<string, unknown>) =>
    options ? `${key} ${Object.values(options).join(' ')}` : key;
  return { useCamapTranslation: () => ({ t }) };
});
jest.mock('react-i18next', () => {
  const t = (key: string) => key;
  return { useTranslation: () => ({ t }) };
});
jest.mock('@utils/url', () => ({ ...jest.requireActual('@utils/url'), goTo: jest.fn() }));

type Summary = CatalogSummaryQuery['catalogSummary'];

const PAYMENTS: Summary['payments'] = {
  __typename: 'CatalogSummaryPayments',
  ordersTotal: 2400,
  paymentsTotal: 1850,
  dueTotal: 580,
  overpaidTotal: 30,
  debtorsCount: 3,
  areClosed: false,
  isOverdue: false,
};

const SUMMARY: Summary = {
  __typename: 'CatalogSummary',
  catalogId: 1,
  isClassic: true,
  startDate: '2098-12-02',
  endDate: '2099-04-01',
  isEnded: false,
  distribMinOrdersTotal: 0,
  catalogMinOrdersTotal: 0,
  absences: null,
  contact: { __typename: 'CatalogSummaryContact', name: 'MARTIN Ada', email: 'ada@example.org', phone: null },
  contactMemberId: 5,
  vendor: { __typename: 'CatalogSummaryContact', name: 'Ferme', email: null, phone: '01 02 03 04 05' },
  vendorPageId: 6,
  activeProductsCount: 12,
  distributionsCount: 20,
  pastDistributionsCount: 6,
  nextDistribution: {
    __typename: 'CatalogSummaryDistribution',
    distributionId: 7,
    start: '2099-01-09T17:00:00.000Z',
    end: '2099-01-09T19:00:00.000Z',
    placeName: 'Salle des fêtes',
    ordersCount: 18,
    ordersTotal: 342,
    absencesCount: 0,
    orderEnd: null,
  },
  subscriptionsCount: 24,
  alternatingSubscriptionsCount: 2,
  payments: PAYMENTS,
  vacancies: [],
};

const VISIBILITY = {
  request: { query: CatalogHomeVisibilityDocument, variables: { catalogId: 1 } },
  result: {
    data: {
      catalogHomeVisibility: {
        __typename: 'CatalogHomeVisibility',
        visible: true,
        hiddenReasons: [],
        startDate: '2098-12-02T00:00:00.000Z',
        endDate: '2099-04-01T00:00:00.000Z',
        nextOrdersOpening: null,
      },
    },
  },
};

describe('CatalogSummary', () => {
  afterEach(() => {
    cleanup();
    jest.clearAllMocks();
  });

  const request = { query: CatalogSummaryDocument, variables: { catalogId: 1 } };
  const show = async (summary: Partial<Summary> = {}, deleteToken?: string) => {
    const view = render(
      <MockedProvider
        mocks={[VISIBILITY, { request, result: { data: { catalogSummary: { ...SUMMARY, ...summary } } } }]}
      >
        <CatalogSummary catalogId={1} deleteToken={deleteToken} />
      </MockedProvider>,
    );
    await view.findByText('payments.title');
    return view;
  };
  const getHref = (view: ReturnType<typeof render>, name: string) =>
    view.getByRole('link', { name }).getAttribute('href');

  it('shows where a classic contract stands', async () => {
    const view = await show();
    const visibility = await view.findByText('visible');
    const title = view.getByRole('heading', { name: /^title.classic/ });
    expect(title.compareDocumentPosition(visibility)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    view.getByText('Salle des fêtes');
    view.getByText(/^nextDistribution.orders 18 342/);
    expect(view.queryByText(/^nextDistribution.ordersClose/)).toBeNull();
    view.getByText('subscriptions.count 24');
    view.getByText('subscriptions.alternating 2');
    view.getByText(/^payments.paid 1.850/);
    view.getByText(/^payments.overpaid 30/);
    view.getByText(/^payments.total 2.400/);
    view.getByText(/^payments.due 580/);
    view.getByText('progress.ongoing 6 6 20 1 avril 2099');
    view.getByText(/title.classic 2 décembre 2098 1 avril 2099/);
    view.getByText(/ada@example.org/);
    expect(view.queryByRole('link', { name: /@/ })).toBeNull();
    expect(getHref(view, 'MARTIN Ada')).toBe('/member/view/5');
    expect(getHref(view, 'Ferme')).toBe('/vendor/view/6');
    expect(view.queryByRole('link', { name: /^links/ })).toBeNull();
    expect(getHref(view, '01 02 03 04 05')).toBe('tel:0102030405');
    expect(getHref(view, 'details.activeProducts 12')).toBe('/contractAdmin/products/1');
    expect(getHref(view, 'actions.edit')).toBe('/contractAdmin/edit/1');
    expect(getHref(view, 'actions.duplicate')).toBe('/contractAdmin/duplicate/1');
  });

  it('shows the minimums and the absences only when there are some', async () => {
    const view = await show();
    expect(view.queryByText(/Minimum|absences/)).toBeNull();
    cleanup();

    const { nextDistribution } = SUMMARY;
    const complete = await show({
      distribMinOrdersTotal: 10,
      catalogMinOrdersTotal: 150,
      absences: {
        __typename: 'CatalogSummaryAbsences',
        maxCount: 2,
        startDate: '2099-02-01',
        endDate: '2099-03-30',
      },
      nextDistribution: nextDistribution && { ...nextDistribution, absencesCount: 3 },
    });
    complete.getByText(/^subscriptions.distribMinimum 10/);
    complete.getByText(/^subscriptions.catalogMinimum 150/);
    complete.getByText('subscriptions.absences 2 1 févr. 2099 30 mars 2099');
    complete.getByText('nextDistribution.absences 3');
    cleanup();

    const single = await show({ subscriptionsCount: 0, catalogMinOrdersTotal: 150 });
    single.getByText('subscriptions.none');
    single.getByText(/^subscriptions.catalogMinimum 150/);
    expect(single.queryByText(/^subscriptions.distribMinimum/)).toBeNull();
  });

  it('does not link to pages the user cannot open', async () => {
    const view = await show({ contactMemberId: null, vendorPageId: null });
    view.getByText(/MARTIN Ada/);
    expect(view.queryByRole('link', { name: /MARTIN|Ferme/ })).toBeNull();
  });

  it('shows nothing to do when there is nothing', async () => {
    const view = await show();
    expect(view.queryByText('todo.title')).toBeNull();
  });

  it('gives the closing date of the orders of a variable contract', async () => {
    const { nextDistribution } = SUMMARY;
    const view = await show({
      isClassic: false,
      nextDistribution: nextDistribution && { ...nextDistribution, orderEnd: '2099-01-07T12:00:00.000Z' },
    });
    view.getByText(/^nextDistribution.ordersCloseOn mercredi 7 janvier/);
    view.getByText(/^title.variable/);
    view.getByText(/^payments.totalToDate 2.400/);
    cleanup();
    const closed = await show({
      isClassic: false,
      nextDistribution: nextDistribution && { ...nextDistribution, orderEnd: '2020-01-07T12:00:00.000Z' },
    });
    closed.getByText(/^nextDistribution.ordersClosedOn/);
  });

  it('lists what has to be done, with the links', async () => {
    const view = await show({
      payments: { ...PAYMENTS, isOverdue: true },
      activeProductsCount: 0,
      vacancies: [
        {
          __typename: 'CatalogSummaryVacancy',
          multiDistribId: 9,
          start: '2099-01-16T17:00:00.000Z',
          roleNames: ['Accueil', 'Caisse'],
        },
      ],
    });
    view.getByText(/^todo.unpaid 3 580/);
    view.getByText(/^todo.vacancy vendredi 16 janvier Accueil, Caisse/);
    view.getByText('todo.noProduct');
    expect(getHref(view, 'links.volunteers')).toBe('/distribution/volunteersCalendar/9');
    expect(getHref(view, 'links.products')).toBe('/contractAdmin/products/1');
  });

  it('shows a new contract without anything', async () => {
    const view = await show({
      contact: null,
      activeProductsCount: 0,
      distributionsCount: 0,
      pastDistributionsCount: 0,
      nextDistribution: null,
      subscriptionsCount: 0,
      alternatingSubscriptionsCount: 0,
      payments: { ...PAYMENTS, ordersTotal: 0, paymentsTotal: 0, dueTotal: 0, overpaidTotal: 0, debtorsCount: 0 },
    });
    view.getByText('todo.noDistribution');
    view.getByText('todo.noProduct');
    view.getByText('nextDistribution.none');
    view.getByText('subscriptions.none');
    view.getByText('payments.none');
    expect(view.queryByText(/^progress/)).toBeNull();
    expect(view.queryByText(/details.contact/)).toBeNull();
  });

  it('does not ask for dates nor products in an ended contract', async () => {
    const view = await show({
      isEnded: true,
      activeProductsCount: 0,
      nextDistribution: null,
      payments: { ...PAYMENTS, areClosed: true },
    });
    expect(view.queryByText('todo.title')).toBeNull();
    view.getByText('progress.ended 20 20 1 avril 2099');
    view.getByText('payments.closed');
    expect(view.queryByText(/^payments.due/)).toBeNull();
  });

  it('tells when everything is paid', async () => {
    const view = await show({ payments: { ...PAYMENTS, paymentsTotal: 2400, dueTotal: 0, overpaidTotal: 0 } });
    view.getByText('payments.settled');
    expect(view.queryByText(/^payments.overpaid/)).toBeNull();
  });

  it('deletes only once confirmed', async () => {
    const view = await show({}, 'a&b');
    fireEvent.click(view.getByRole('button', { name: 'actions.delete' }));
    view.getByText('deletion.refused');
    fireEvent.click(view.getByRole('button', { name: 'actions.cancel' }));
    await waitFor(() => expect(view.queryByRole('dialog')).toBeNull());
    expect(goTo).not.toHaveBeenCalled();
    fireEvent.click(view.getByRole('button', { name: 'actions.delete' }));
    fireEvent.click(view.getByRole('button', { name: 'actions.delete' }));
    expect(goTo).toHaveBeenCalledWith('/contractAdmin/delete/1?token=a%26b');
  });

  it('hides the deletion without the right', async () => {
    const view = await show();
    expect(view.queryByRole('button', { name: 'actions.delete' })).toBeNull();
  });

  it('shows the error', async () => {
    const view = render(
      <MockedProvider mocks={[VISIBILITY, { request, result: { errors: [new GraphQLError('Forbidden')] } }]}>
        <CatalogSummary catalogId={1} />
      </MockedProvider>,
    );
    await view.findByText(/Forbidden/i);
  });
});
