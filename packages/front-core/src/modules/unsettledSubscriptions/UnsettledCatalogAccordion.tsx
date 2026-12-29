import { UnsettledCatalogsQuery } from '@gql';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Link,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { formatDateFr, formatUserName } from '@utils/fomat';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { formatCurrency } from 'camap-common';
import { parseISO } from 'date-fns';
import React from 'react';

interface Props {
  catalog: UnsettledCatalogsQuery['unsettledCatalogs'][number];
}

const UnsettledCatalogAccordion = ({ catalog }: Props) => {
  const { t } = useCamapTranslation({ t: 'unsettled-subscriptions' });
  const { id, name, vendorName, startDate, endDate, balance, subscriptions } = catalog;

  return (
    // un groupe peut avoir des centaines de catalogues : les souscriptions ne sont affichées qu'à l'ouverture
    <Accordion variant="outlined" TransitionProps={{ unmountOnExit: true }}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Box flexGrow={1}>
          <Typography fontWeight="bold">
            {name} - {vendorName}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t('period', { startDate: formatDateFr(parseISO(startDate)), endDate: formatDateFr(parseISO(endDate)) })}
          </Typography>
        </Box>
        <Box textAlign="right" mr={2}>
          <Typography color="error.main" fontWeight="bold" whiteSpace="nowrap">
            {formatCurrency(balance)}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t('subscriptions', { count: subscriptions.length })}
          </Typography>
        </Box>
      </AccordionSummary>
      <AccordionDetails>
        <Table size="small" aria-label={name}>
          <TableHead>
            <TableRow>
              <TableCell>{t('member')}</TableCell>
              <TableCell align="right">{t('balance')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {subscriptions.map((subscription) => (
              <TableRow key={`${subscription.subscriptionId}-${subscription.userId}`}>
                <TableCell>
                  <Link href={`/contractAdmin/subscriptions/payments/${subscription.subscriptionId}`}>
                    {formatUserName(subscription.user)}
                  </Link>
                  {subscription.user2 && (
                    <Typography variant="body2" color="text.secondary">
                      {t('alternatedWith', { name: formatUserName(subscription.user2) })}
                    </Typography>
                  )}
                </TableCell>
                <TableCell align="right" sx={{ color: 'error.main', fontWeight: 'bold', whiteSpace: 'nowrap' }}>
                  {formatCurrency(subscription.balance)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Box mt={2}>
          <Button variant="outlined" size="small" href={`/contractAdmin/subscriptions/massPayments/${id}`}>
            {t('massPayments')}
          </Button>
        </Box>
      </AccordionDetails>
    </Accordion>
  );
};

export default UnsettledCatalogAccordion;
