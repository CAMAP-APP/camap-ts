import { GraphQLFormattedError } from 'graphql/error/GraphQLError';
import { useTranslation } from 'react-i18next';
import AlertError from '../AlertError';

export interface ApolloGqlErrorAlertProps {
  graphqlError: GraphQLFormattedError;
}

/** Réponse d'une exception de l'API ; `options` : valeurs à insérer dans la traduction */
interface NestErrorResponse {
  options?: Record<string, string>;
}

/** Le message de l'API est une clé de errors.json, ou un texte à afficher tel quel */
const ApolloGqlErrorAlert = ({ graphqlError: { message, extensions } }: ApolloGqlErrorAlertProps) => {
  const { t } = useTranslation('errors');
  const response = extensions?.originalError as NestErrorResponse | undefined;

  return (
    <AlertError message={t(`errors:${message || extensions?.code}`, { ...response?.options, defaultValue: message })} />
  );
};

export default ApolloGqlErrorAlert;
