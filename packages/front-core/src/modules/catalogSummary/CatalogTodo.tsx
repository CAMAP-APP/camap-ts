import { CatalogSummaryQuery } from '@gql';
import { Alert, AlertTitle, Box, Link } from '@mui/material';
import { formatDateFr } from '@utils/fomat';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { formatCurrency } from 'camap-common';
import React from 'react';

interface CatalogTodoProps {
  summary: CatalogSummaryQuery['catalogSummary'];
}

interface Task {
  key: string;
  text: string;
  href: string;
  link: string;
}

/** Ce que le gestionnaire du catalogue doit faire, rien s'il n'y a rien à faire */
const CatalogTodo = ({ summary }: CatalogTodoProps) => {
  const { t } = useCamapTranslation({ t: 'catalog-summary' });
  const { catalogId, isEnded, payments, vacancies, distributionsCount, activeProductsCount } = summary;

  const tasks: Task[] = vacancies.map(({ multiDistribId, start, roleNames }) => ({
    key: `vacancy-${multiDistribId}`,
    text: t('todo.vacancy', { date: formatDateFr(new Date(start), 'EEEE d MMMM'), roles: roleNames.join(', ') }),
    href: `/distribution/volunteersCalendar/${multiDistribId}`,
    link: 'volunteers',
  }));
  if (payments.isOverdue) {
    tasks.unshift({
      key: 'unpaid',
      text: t('todo.unpaid', { count: payments.debtorsCount, amount: formatCurrency(payments.dueTotal) }),
      href: `/contractAdmin/subscriptions/${catalogId}`,
      link: 'subscriptions',
    });
  }
  if (!isEnded && distributionsCount === 0) {
    tasks.push({
      key: 'noDistribution',
      text: t('todo.noDistribution'),
      href: `/contractAdmin/distributions/${catalogId}`,
      link: 'distributions',
    });
  }
  if (!isEnded && activeProductsCount === 0) {
    tasks.push({
      key: 'noProduct',
      text: t('todo.noProduct'),
      href: `/contractAdmin/products/${catalogId}`,
      link: 'products',
    });
  }
  if (tasks.length === 0) return null;

  return (
    <Alert severity="warning" variant="standard">
      <AlertTitle>{t('todo.title')}</AlertTitle>
      <Box component="ul" m={0} pl={2.5}>
        {tasks.map(({ key, text, href, link }) => (
          <li key={key}>
            {text} <Link href={href}>{t(`links.${link}`)}</Link>
          </li>
        ))}
      </Box>
    </Alert>
  );
};

export default CatalogTodo;
