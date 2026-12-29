import { cleanup, render } from '@testing-library/react';
import React from 'react';
import CsaCatalogContextProvider, { CsaCatalogContext } from './CsaCatalog.context';

const mockGetAbsences = jest.fn();
let mockCanEdit = false;

jest.mock('./requests', () => {
  const noop = () => {};
  const catalog = {
    type: 0,
    products: [],
    absentDistribsMaxNb: 1,
    distributions: [1, 2].map((id) => ({
      id,
      distributionStartDate: '2099-01-01',
      distributionEndDate: '2099-01-01',
      orderStartDate: '2098-01-01',
      orderEndDate: '2098-12-31',
    })),
  };
  const subscription = {
    id: 5,
    distributions: [1, 2].map((id) => ({ id, orders: [] })),
    absentDistribIds: [2],
    defaultOrder: [],
  };
  const readOnly = { ...subscription, canEdit: false };
  const editable = { ...subscription, canEdit: true };
  return {
    useRestCatalogGet: () => ({ data: catalog }),
    useRestStocksGet: () => [noop, {}],
    useRestSubscriptionGet: () => [noop, { data: mockCanEdit ? editable : readOnly }],
    useRestSubscriptionAbsencesLazyGet: () => [mockGetAbsences, {}],
  };
});

const Distributions = () => {
  const { distributions } = React.useContext(CsaCatalogContext);
  return <>{distributions.map(({ id, state }) => `${id}:${state}`).join(' ')}</>;
};

const renderContext = () =>
  render(
    <CsaCatalogContextProvider catalogId={7} initialSubscriptionId={5}>
      <Distributions />
    </CsaCatalogContextProvider>,
  );

describe('CsaCatalogContext', () => {
  afterEach(() => {
    cleanup();
    mockGetAbsences.mockClear();
  });

  it('uses the absences of the subscription when it is read-only', () => {
    mockCanEdit = false;
    const view = renderContext();

    expect(mockGetAbsences).not.toHaveBeenCalled();
    const [first, second] = (view.container.textContent ?? '').split(' ').map((d) => d.split(':')[1]);
    expect(first).not.toBe(second);
  });

  it('asks for the possible absences when the subscription can be edited', () => {
    mockCanEdit = true;
    renderContext();

    expect(mockGetAbsences).toHaveBeenCalledWith('5');
  });
});
