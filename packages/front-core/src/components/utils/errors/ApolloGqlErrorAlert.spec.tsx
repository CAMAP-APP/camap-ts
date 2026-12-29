import { cleanup, render } from '@testing-library/react';
import i18n from 'i18next';
import React from 'react';
import { initReactI18next } from 'react-i18next';
import ApolloGqlErrorAlert from './ApolloGqlErrorAlert';

describe('ApolloGqlErrorAlert', () => {
  beforeAll(() =>
    i18n.use(initReactI18next).init({
      lng: 'fr',
      resources: { fr: { errors: { negativeBalance: 'Solde négatif : {{balance}}', FORBIDDEN: 'Interdit' } } },
    }),
  );

  afterEach(cleanup);

  it('translates a known message, with its values', () => {
    const extensions = { code: 'FORBIDDEN', originalError: { statusCode: 403, options: { balance: '-43' } } };
    const view = render(<ApolloGqlErrorAlert graphqlError={{ message: 'negativeBalance', extensions }} />);
    view.getByText('Solde négatif : -43');
  });

  it('shows the other messages as is, or the code without any message', () => {
    const view = render(<ApolloGqlErrorAlert graphqlError={{ message: 'Refusé : (< 1 mois).' }} />);
    view.getByText('Refusé : (< 1 mois).');
    view.rerender(<ApolloGqlErrorAlert graphqlError={{ message: '', extensions: { code: 'FORBIDDEN' } }} />);
    view.getByText('Interdit');
  });
});
