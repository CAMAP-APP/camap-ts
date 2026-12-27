import { MockedProvider, MockedResponse } from '@apollo/client/testing';
import { MassPaymentsFormDocument, PaymentTypeId, RecordMassPaymentsDocument } from '@gql';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { GraphQLError } from 'graphql';
import React from 'react';
import MassPayments from './MassPayments.module';

jest.mock('@utils/hooks/use-camap-translation', () => {
  const t = (key: string) => key;
  return { useCamapTranslation: () => ({ t }) };
});

const CATALOG_ID = 7;

const subscription = (id: number, lastName: string, balance: number) => ({
  __typename: 'MassPaymentsSubscription',
  subscriptionId: id,
  userId: id + 100,
  isSplit: false,
  user: { __typename: 'MassPaymentsMember', firstName: 'Zoé', lastName },
  user2: null,
  startDate: '2026-01-01',
  endDate: '2026-12-31',
  balance,
});

const formMock = (adamBalance: number): MockedResponse => ({
  request: { query: MassPaymentsFormDocument, variables: { catalogId: CATALOG_ID } },
  result: {
    data: {
      massPaymentsForm: {
        __typename: 'MassPaymentsForm',
        catalogId: CATALOG_ID,
        paymentTypes: [PaymentTypeId.cash, PaymentTypeId.check],
        subscriptions: [subscription(1, 'Adam', adamBalance), subscription(2, 'Zola', 0)],
      },
    },
  },
});

const recordRequest = {
  query: RecordMassPaymentsDocument,
  variables: {
    catalogId: CATALOG_ID,
    input: { payments: [{ subscriptionId: 1, userId: 101, type: PaymentTypeId.cash, label: 'defaultLabel', amount: 30.5 }] },
  },
};

const renderForm = async (mocks: MockedResponse[]) => {
  const form = render(
    <MockedProvider mocks={mocks}>
      <MassPayments catalogId={CATALOG_ID} />
    </MockedProvider>,
  );
  await form.findByLabelText('amount : ADAM Zoé');
  const getInput = (label: string) => form.getByLabelText(label) as HTMLInputElement;
  const getSubmit = () => form.getByRole('button', { name: 'submit' }) as HTMLButtonElement;
  return { ...form, getInput, getSubmit };
};

describe('MassPayments', () => {
  afterEach(cleanup);

  it('prefills the amounts due, records them, then empties the form with the new balances', async () => {
    const recordMock: MockedResponse = { request: recordRequest, result: { data: { recordMassPayments: 1 } } };
    const form = await renderForm([formMock(-30.5), recordMock, formMock(0)]);
    expect(form.getSubmit().disabled).toBe(true);

    fireEvent.click(form.getByText('prefillAll'));
    fireEvent.change(form.getInput('paymentType : ADAM Zoé'), { target: { value: PaymentTypeId.cash } });
    await waitFor(() => expect(form.getSubmit().disabled).toBe(false));
    expect(form.getInput('amount : ADAM Zoé').value).toBe('30.5');
    expect(form.getInput('amount : ZOLA Zoé').value).toBe('');

    fireEvent.click(form.getSubmit());
    await form.findByText('recorded');
    await waitFor(() => expect(form.queryByText(/-30,50/)).toBeNull());
    expect(form.getInput('amount : ADAM Zoé').value).toBe('');
    expect(form.getSubmit().disabled).toBe(true);
  });

  it('keeps the payments typed when they could not be recorded', async () => {
    const failedMock: MockedResponse = { request: recordRequest, result: { errors: [new GraphQLError('failure')] } };
    const form = await renderForm([formMock(-30.5), failedMock]);

    fireEvent.click(form.getInput('amount : ADAM Zoé'));
    fireEvent.change(form.getInput('paymentType : ADAM Zoé'), { target: { value: PaymentTypeId.cash } });
    await waitFor(() => expect(form.getSubmit().disabled).toBe(false));
    fireEvent.click(form.getSubmit());

    await form.findByRole('alert');
    expect(form.getInput('amount : ADAM Zoé').value).toBe('30.5');
    expect(form.queryByText('recorded')).toBeNull();
  });

  it('empties the form even if the balances cannot be read again after the recording', async () => {
    const recordMock: MockedResponse = { request: recordRequest, result: { data: { recordMassPayments: 1 } } };
    const refetchFailure: MockedResponse = { request: formMock(0).request, error: new Error('network') };
    const form = await renderForm([formMock(-30.5), recordMock, refetchFailure]);

    fireEvent.click(form.getByText('prefillAll'));
    fireEvent.change(form.getInput('paymentType : ADAM Zoé'), { target: { value: PaymentTypeId.cash } });
    await waitFor(() => expect(form.getSubmit().disabled).toBe(false));
    fireEvent.click(form.getSubmit());

    await form.findByText('recorded');
    expect(form.getInput('amount : ADAM Zoé').value).toBe('');
  });
});
