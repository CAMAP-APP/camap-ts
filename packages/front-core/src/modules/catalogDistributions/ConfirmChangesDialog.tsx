import { CatalogDistributionsFragment } from '@gql';
import ConfirmDialog from '@components/utils/ConfirmDialog';
import { Alert, Typography } from '@mui/material';
import { formatDateFr } from '@utils/fomat';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { formatCurrency, roundPrice } from 'camap-common';
import React from 'react';
import { CatalogDate, getStart, isPast } from './catalogDistributions.utils';

interface ConfirmChangesDialogProps {
  catalog: CatalogDistributionsFragment;
  /** Dates auxquelles le producteur participera après l'enregistrement */
  remaining: CatalogDate[];
  added: CatalogDate[];
  removed: CatalogDate[];
  onCancel: () => void;
  onConfirm: () => void;
}

const ConfirmChangesDialog = ({ catalog, remaining, added, removed, onCancel, onConfirm }: ConfirmChangesDialogProps) => {
  const { t } = useCamapTranslation({ t: 'catalog-distributions' });
  const { vendorName, hasCommittedDates, catalogMinOrdersTotal, hasSubscriptions } = catalog;
  const hasRemovedOrders = removed.some(({ ordersCount }) => ordersCount > 0);
  // une date ne peut être ajoutée que si elle ne coûte rien aux adhérents
  const amountsChange = hasSubscriptions && hasRemovedOrders;
  // même calcul que l'API, qui réduit le minimum en proportion des dates gardées : une date ajoutée n'y change rien
  const keptCount = remaining.length - added.length;
  const reducedMinimum =
    hasSubscriptions && removed.length > 0
      ? roundPrice((catalogMinOrdersTotal * keptCount) / (keptCount + removed.length))
      : 0;
  const now = new Date();
  const isPastAdded = added.some((date) => isPast(date, now));
  const isRemovalFinal = removed.length > 0 && hasCommittedDates && hasSubscriptions;

  const describe = (key: string, dates: CatalogDate[]) =>
    t(key, {
      count: dates.length,
      vendor: vendorName,
      from: formatDateFr(getStart(dates[0])),
      to: formatDateFr(getStart(dates[dates.length - 1])),
    });

  return (
    <ConfirmDialog
      open
      fullWidth
      title={t('confirmTitle')}
      cancelButtonLabel={t('cancel')}
      confirmButtonLabel={t('confirm')}
      onCancel={onCancel}
      onConfirm={onConfirm}
      content={
        <>
          {added.length > 0 && <Typography gutterBottom>{describe('confirmAdded', added)}</Typography>}
          {removed.length > 0 && <Typography gutterBottom>{describe('confirmRemoved', removed)}</Typography>}
          {added.length > 0 && <Typography gutterBottom>{t(hasCommittedDates ? 'removalRuleCommitted' : 'removalRule')}</Typography>}
          {(amountsChange || isPastAdded || hasRemovedOrders || isRemovalFinal || reducedMinimum > 0) && (
            <Alert severity="warning">
              {isPastAdded && <div>{t('pastFinal')}</div>}
              {hasRemovedOrders && <div>{t('ordersDeleted')}</div>}
              {isRemovalFinal && <div>{t('removalFinal')}</div>}
              {reducedMinimum > 0 && (
                <div>
                  {t('minimumChange', {
                    before: formatCurrency(catalogMinOrdersTotal),
                    after: formatCurrency(reducedMinimum),
                  })}
                </div>
              )}
              {amountsChange && <div>{t('amountsChange')}</div>}
            </Alert>
          )}
        </>
      }
    />
  );
};

export default ConfirmChangesDialog;
