import { cleanup, render } from '@testing-library/react';
import React from 'react';
import { CsaCatalogContext } from '../CsaCatalog.context';
import { RestCsaSubscription } from '../interfaces';
import CsaCatalogSubscription from './CsaCatalogSubscription';

jest.mock('@utils/hooks/use-camap-translation', () => {
  const t = (key: string, options?: { name?: string; otherName?: string }) =>
    options?.otherName ? `${key} ${options.name} / ${options.otherName}` : key;
  return { useCamapTranslation: () => ({ t, tCommon: t }) };
});

jest.mock('../requests', () => ({
  useRestUpdateSubscriptionAbsencesPost: () => [jest.fn(), {}],
  useRestCatalogAbsencesLazyGet: () => [jest.fn(), {}],
}));

const subscription: RestCsaSubscription = {
  id: 5,
  catalogId: 7,
  startDate: '2026-01-01',
  endDate: '2099-12-31',
  distributions: [],
  absentDistribIds: [3],
  constraints: '',
  totalOrdered: 30,
  balance: -30,
  shareOwner: { firstName: 'Zoé', lastName: 'Zola' },
  user: { firstName: 'Adam', lastName: 'Durand' },
  user2: { firstName: 'Zoé', lastName: 'Zola' },
  defaultOrder: [],
  minSubscriptionOrder: 0,
  canEdit: true,
  canMemberEditConstOrders: false,
};

const ContextDefaults = ({
  canEdit,
  endDate = '2099-12-31',
  hasAbsences = true,
  shareOwner = subscription.shareOwner,
  constraints = '',
}: {
  canEdit: boolean;
  endDate?: string;
  hasAbsences?: boolean;
  shareOwner?: RestCsaSubscription['shareOwner'];
  constraints?: string;
}) => {
  const context = React.useContext(CsaCatalogContext);
  const subscriptionAbsences = {
    startDate: '2026-01-01',
    endDate: '2099-12-31',
    absentDistribsNb: 1,
    absentDistribIds: [3],
    closedDistribIds: [],
    possibleAbsentDistribs: [],
  } as unknown as typeof context.subscriptionAbsences;
  return (
    <CsaCatalogContext.Provider
      value={{
        ...context,
        subscription: { ...subscription, canEdit, endDate, shareOwner, constraints },
        subscriptionAbsences: hasAbsences ? subscriptionAbsences : undefined,
      }}
    >
      <CsaCatalogSubscription />
    </CsaCatalogContext.Provider>
  );
};

describe('CsaCatalogSubscription', () => {
  afterEach(cleanup);

  it('lets the holder change the absences and cancel the subscription', () => {
    const view = render(<ContextDefaults canEdit />);
    expect(view.getByText('change')).toBeTruthy();
    expect(view.getByText('cancelSubscription')).toBeTruthy();
  });

  it('names the second member next to the share of the holder', () => {
    const view = render(<ContextDefaults canEdit shareOwner={subscription.user} />);
    expect(view.getByText('shareOf DURAND Adam / ZOLA Zoé')).toBeTruthy();
  });

  // the constraints contain the names of the products
  it('shows the constraints without running the code they contain', () => {
    const view = render(
      <ContextDefaults canEdit constraints={'2 x Pain<br /><img src="x" onerror="window.essai=1">'} />,
    );
    const constraints = view.getByText(/2 x Pain/);
    expect(constraints.querySelector('br')).toBeTruthy();
    expect(constraints.innerHTML).not.toContain('onerror');
  });

  it('scrolls to the absences when the link asks for it', () => {
    const scrollIntoView = jest.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    render(<ContextDefaults canEdit />);
    expect(scrollIntoView).not.toHaveBeenCalled();
    cleanup();

    window.location.hash = '#absences';
    render(<ContextDefaults canEdit />);
    window.location.hash = '';
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.instances[0].textContent).toContain('myAbsences');
  });

  it('is read-only for the second member', () => {
    const view = render(<ContextDefaults canEdit={false} />);
    expect(view.getByText('shareOf ZOLA Zoé / DURAND Adam')).toBeTruthy();
    expect(view.getByText('payments')).toBeTruthy();
    expect(view.queryByText('change')).toBeNull();
    expect(view.queryByText('cancelSubscription')).toBeNull();
  });

  it('does not wait for the absences, refused to a members manager', () => {
    const view = render(<ContextDefaults canEdit={false} hasAbsences={false} />);
    expect(view.getByText('numberOfDistributionsWithAbsences')).toBeTruthy();
    expect(view.queryByText('change')).toBeNull();
  });

  it('is read-only once the contract is ended', () => {
    const view = render(<ContextDefaults canEdit endDate="2024-12-31" />);
    expect(view.queryByText('change')).toBeNull();
    expect(view.queryByText('cancelSubscription')).toBeNull();
  });
});
