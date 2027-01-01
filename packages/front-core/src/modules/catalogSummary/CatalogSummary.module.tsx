import CamapIcon, { CamapIconId } from '@components/utils/CamapIcon';
import CircularProgressBox from '@components/utils/CircularProgressBox';
import ConfirmDialog from '@components/utils/ConfirmDialog';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { CatalogSummaryQuery, useCatalogSummaryQuery } from '@gql';
import { Box, Button, Link, Typography } from '@mui/material';
import { firstLetterUppercase, formatDateFr, formatTime } from '@utils/fomat';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { goTo } from '@utils/url';
import { formatCurrency } from 'camap-common';
import { parseISO } from 'date-fns';
import React from 'react';
import CatalogVisibility from '../catalogVisibility/CatalogVisibility.module';
import CatalogTodo from './CatalogTodo';
import SummaryCard from './SummaryCard';

export interface CatalogSummaryProps {
  catalogId: number;
  /** Jeton de la suppression, absent si l'utilisateur n'a pas le droit de supprimer le catalogue */
  deleteToken?: string | null;
}

type Contact = CatalogSummaryQuery['catalogSummary']['vendor'];

const DAY_FORMAT = 'd MMMM yyyy';
const SHORT_DAY_FORMAT = 'd MMM yyyy';
const DAY_TIME_FORMAT = "EEEE d MMMM 'à' H'h'mm";

const ContactDetails = ({ contact: { name, email, phone }, href }: { contact: Contact; href: string | null }) => (
  <>
    {href ? <Link href={href}>{name}</Link> : name}
    {email && (
      <Box component="span" sx={{ overflowWrap: 'anywhere' }}>
        {`, ${email}`}
      </Box>
    )}
    {phone && (
      <>
        {', '}
        <Link href={`tel:${phone.replace(/\s/g, '')}`}>{phone}</Link>
      </>
    )}
  </>
);

/** Où en est un catalogue, pour ceux qui le gèrent */
const CatalogSummary = ({ catalogId, deleteToken }: CatalogSummaryProps) => {
  const { t } = useCamapTranslation({ t: 'catalog-summary' });
  const { data, error } = useCatalogSummaryQuery({ variables: { catalogId }, fetchPolicy: 'network-only' });
  const [isDeleting, setIsDeleting] = React.useState(false);

  if (error) return <ApolloErrorAlert error={error} />;
  if (!data) return <CircularProgressBox />;

  const summary = data.catalogSummary;
  const { isClassic, absences, nextDistribution, payments, contact, contactMemberId, vendorPageId, distributionsCount, pastDistributionsCount } = summary;
  const endDate = formatDateFr(parseISO(summary.endDate), DAY_FORMAT);

  const renderNextDistribution = () => {
    if (!nextDistribution) return <Typography>{t('nextDistribution.none')}</Typography>;
    const { start, end, placeName, ordersCount, ordersTotal, absencesCount, orderEnd } = nextDistribution;
    const closing = orderEnd ? new Date(orderEnd) : null;
    return (
      <>
        <Typography fontWeight="bold">
          {firstLetterUppercase(
            t('nextDistribution.hours', {
              date: formatDateFr(new Date(start), 'EEE d MMM'),
              start: formatTime(new Date(start)),
              end: formatTime(new Date(end)),
            }),
          )}
        </Typography>
        <Typography>{placeName}</Typography>
        <Typography>
          {ordersCount > 0
            ? t('nextDistribution.orders', { count: ordersCount, amount: formatCurrency(ordersTotal) })
            : t('nextDistribution.noOrder')}
        </Typography>
        {absencesCount > 0 && <Typography>{t('nextDistribution.absences', { count: absencesCount })}</Typography>}
        {closing && (
          <Typography color="text.secondary">
            {t(closing > new Date() ? 'nextDistribution.ordersCloseOn' : 'nextDistribution.ordersClosedOn', {
              date: formatDateFr(closing, DAY_TIME_FORMAT),
            })}
          </Typography>
        )}
      </>
    );
  };

  const renderSubscriptions = () => {
    const { subscriptionsCount, alternatingSubscriptionsCount, distribMinOrdersTotal, catalogMinOrdersTotal } = summary;
    return (
      <>
        <Typography fontWeight={subscriptionsCount > 0 ? 'bold' : undefined}>
          {subscriptionsCount > 0 ? t('subscriptions.count', { count: subscriptionsCount }) : t('subscriptions.none')}
        </Typography>
        {alternatingSubscriptionsCount > 0 && (
          <Typography>{t('subscriptions.alternating', { count: alternatingSubscriptionsCount })}</Typography>
        )}
        {distribMinOrdersTotal > 0 && (
          <Typography color="text.secondary">
            {t('subscriptions.distribMinimum', { amount: formatCurrency(distribMinOrdersTotal) })}
          </Typography>
        )}
        {catalogMinOrdersTotal > 0 && (
          <Typography color="text.secondary">
            {t('subscriptions.catalogMinimum', { amount: formatCurrency(catalogMinOrdersTotal) })}
          </Typography>
        )}
        {absences && (
          <Typography color="text.secondary">
            {t('subscriptions.absences', {
              count: absences.maxCount,
              start: formatDateFr(parseISO(absences.startDate), SHORT_DAY_FORMAT),
              end: formatDateFr(parseISO(absences.endDate), SHORT_DAY_FORMAT),
            })}
          </Typography>
        )}
      </>
    );
  };

  const renderBalance = () => {
    if (payments.areClosed) return <Typography color="text.secondary">{t('payments.closed')}</Typography>;
    if (payments.dueTotal === 0) return <Typography color="success.main">{t('payments.settled')}</Typography>;
    return <Typography>{t('payments.due', { amount: formatCurrency(payments.dueTotal) })}</Typography>;
  };

  const renderPayments = () => {
    const { ordersTotal, paymentsTotal, overpaidTotal } = payments;
    if (ordersTotal === 0 && paymentsTotal === 0) return <Typography>{t('payments.none')}</Typography>;
    return (
      <>
        <Typography fontWeight="bold">{t('payments.paid', { amount: formatCurrency(paymentsTotal) })}</Typography>
        {overpaidTotal > 0 && (
          <Typography color="text.secondary">
            {t('payments.overpaid', { amount: formatCurrency(overpaidTotal) })}
          </Typography>
        )}
        <Typography>
          {t(isClassic ? 'payments.total' : 'payments.totalToDate', { amount: formatCurrency(ordersTotal) })}
        </Typography>
        {renderBalance()}
      </>
    );
  };

  const renderDetail = (label: string, content: React.ReactNode) => (
    <Typography component="div" gutterBottom>
      <strong>{t(`details.${label}`)}</strong> : {content}
    </Typography>
  );

  return (
    <Box display="flex" flexDirection="column" gap={2} mb={2}>
      <Box display="flex" alignItems="center" gap={1.5}>
        <Box
          aria-hidden
          sx={{ bgcolor: '#e5d3bf', borderRadius: 1, px: 1.5, py: 0.5, fontSize: '1.5rem', lineHeight: 1, flexShrink: 0 }}
        >
          <CamapIcon id={isClassic ? CamapIconId.constOrders : CamapIconId.varOrders} />
        </Box>
        <Typography variant="h3" component="h2">
          {t(isClassic ? 'title.classic' : 'title.variable', {
            start: formatDateFr(parseISO(summary.startDate), DAY_FORMAT),
            end: endDate,
          })}
        </Typography>
      </Box>
      <CatalogVisibility catalogId={catalogId} />
      <CatalogTodo summary={summary} />

      <Box display="grid" gap={2} gridTemplateColumns={{ xs: '1fr', md: 'repeat(3, 1fr)' }}>
        <SummaryCard title={t('nextDistribution.title')}>{renderNextDistribution()}</SummaryCard>
        <SummaryCard title={t('subscriptions.title')}>{renderSubscriptions()}</SummaryCard>
        <SummaryCard title={t('payments.title')}>{renderPayments()}</SummaryCard>
      </Box>

      {distributionsCount > 0 && (
        <Typography>
          {summary.isEnded
            ? t('progress.ended', { count: distributionsCount, total: distributionsCount, date: endDate })
            : t('progress.ongoing', {
                count: pastDistributionsCount,
                past: pastDistributionsCount,
                total: distributionsCount,
                date: endDate,
              })}
        </Typography>
      )}

      <Box>
        {contact &&
          renderDetail(
            'contact',
            <ContactDetails contact={contact} href={contactMemberId ? `/member/view/${contactMemberId}` : null} />,
          )}
        {renderDetail(
          'vendor',
          <ContactDetails contact={summary.vendor} href={vendorPageId ? `/vendor/view/${vendorPageId}` : null} />,
        )}
        {renderDetail(
          'products',
          <Link href={`/contractAdmin/products/${catalogId}`}>
            {t('details.activeProducts', { count: summary.activeProductsCount })}
          </Link>,
        )}
      </Box>

      <Box display="flex" flexWrap="wrap" gap={1}>
        <Button variant="contained" href={`/contractAdmin/edit/${catalogId}`}>
          {t('actions.edit')}
        </Button>
        <Button variant="outlined" href={`/contractAdmin/duplicate/${catalogId}`}>
          {t('actions.duplicate')}
        </Button>
        {deleteToken && (
          <Button
            variant="outlined"
            color="error"
            startIcon={<CamapIcon id={CamapIconId.delete} />}
            onClick={() => setIsDeleting(true)}
          >
            {t('actions.delete')}
          </Button>
        )}
      </Box>

      {deleteToken && (
        <ConfirmDialog
          open={isDeleting}
          title={t('deletion.title')}
          cancelButtonLabel={t('actions.cancel')}
          confirmButtonLabel={t('actions.delete')}
          onCancel={() => setIsDeleting(false)}
          onConfirm={() => goTo(`/contractAdmin/delete/${catalogId}?token=${encodeURIComponent(deleteToken)}`)}
          content={
            <>
              <Typography gutterBottom>{t('deletion.refused')}</Typography>
              <Typography>{t('deletion.hide')}</Typography>
            </>
          }
        />
      )}
    </Box>
  );
};

export default CatalogSummary;
