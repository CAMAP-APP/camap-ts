import CircularProgressBox from '@components/utils/CircularProgressBox';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useCatalogDistributionsQuery, useUpdateCatalogDistributionsMutation } from '@gql';
import { Alert, Box, Button, Collapse, Link, Paper, Typography } from '@mui/material';
import { firstLetterUppercase, formatDateFr } from '@utils/fomat';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import CatalogDateRow from './CatalogDateRow';
import {
  applyInterval,
  applyPattern,
  CatalogDate,
  getChanges,
  getLastChecked,
  getStart,
  groupByMonth,
  isChecked,
  isPast,
  keepTurns,
  Pattern,
  toggle,
  ToggledIds,
} from './catalogDistributions.utils';
import ConfirmChangesDialog from './ConfirmChangesDialog';
import IntervalSelector from './IntervalSelector';

export interface CatalogDistributionsProps {
  catalogId: number;
}

const PATTERNS: Pattern[] = ['all', 'none'];

/** Quand aucune date ne peut être ajoutée */
const REMOVAL_PATTERNS: Pattern[] = ['none'];

const NO_CHANGE: ToggledIds = new Set();

/** Participation du producteur d'un catalogue aux distributions du groupe */
const CatalogDistributions = ({ catalogId }: CatalogDistributionsProps) => {
  const { t } = useCamapTranslation({ t: 'catalog-distributions' });
  const { data, error, refetch } = useCatalogDistributionsQuery({
    variables: { catalogId },
    fetchPolicy: 'network-only',
  });
  // l'erreur est affichée depuis saveError, onError évite un rejet non traité
  const [save, { loading: isSaving, error: saveError, reset }] = useUpdateCatalogDistributionsMutation({
    onError: () => undefined,
  });
  const [toggled, setToggled] = React.useState<ToggledIds>(NO_CHANGE);
  const [isPastOpen, setIsPastOpen] = React.useState(false);
  const [isConfirming, setIsConfirming] = React.useState(false);
  const [isSaved, setIsSaved] = React.useState(false);

  const catalog = data?.catalogDistributions;
  const dates = catalog?.distributions ?? [];
  const { added, removed } = getChanges(dates, toggled);
  const hasChanges = added.length + removed.length > 0;

  React.useEffect(() => {
    if (!hasChanges) return undefined;
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // eslint-disable-next-line no-param-reassign
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warnBeforeLeaving);
    return () => window.removeEventListener('beforeunload', warnBeforeLeaving);
  }, [hasChanges]);

  if (error) return <ApolloErrorAlert error={error} />;
  if (!catalog) return <CircularProgressBox />;

  const now = new Date();
  const past = dates.filter((date) => isPast(date, now));
  const upcoming = dates.filter((date) => !isPast(date, now));
  const isAdditionLocked = catalog.hasCommittedDates && catalog.hasSubscriptions;

  const isAlternating = catalog.alternatingSubscriptionsCount > 0;
  const isTurnsNoticeShown = isAlternating && upcoming.some(({ distributionId }) => distributionId !== null);
  const lastChecked = getLastChecked(dates, toggled);
  const isTurnLocked = (date: CatalogDate): boolean =>
    isAlternating && date.distributionId !== null && date !== lastChecked && isChecked(date, toggled);

  const change = (next: ToggledIds) => {
    reset();
    setIsSaved(false);
    setToggled(isAlternating ? keepTurns(dates, next) : next);
  };

  const onConfirm = async (): Promise<void> => {
    setIsConfirming(false);
    const getIds = (changed: CatalogDate[]) => changed.map(({ multiDistribId }) => multiDistribId);
    const result = await save({
      variables: {
        catalogId,
        addedMultiDistribIds: getIds(added),
        removedMultiDistribIds: getIds(removed),
      },
    });
    // après un refus aussi : les dates ont changé entre-temps
    await refetch().catch(() => undefined);
    if (!result.data) return;
    setToggled(NO_CHANGE);
    setIsSaved(true);
  };

  const renderMonths = (shown: CatalogDate[]) =>
    groupByMonth(shown).map((month) => (
      <Box key={month[0].multiDistribId} mb={2}>
        <Typography variant="h4" component="h3">
          {firstLetterUppercase(formatDateFr(getStart(month[0]), 'MMMM yyyy'))}
        </Typography>
        <Box component="ul" m={0} p={0} sx={{ listStyle: 'none' }}>
          {month.map((date) => (
            <CatalogDateRow
              key={date.multiDistribId}
              date={date}
              catalogId={catalogId}
              checked={isChecked(date, toggled)}
              hasOrderDates={!catalog.isClassic}
              disabled={isSaving || isTurnLocked(date)}
              onToggle={() => change(toggle(date, toggled))}
            />
          ))}
        </Box>
      </Box>
    ));

  return (
    <Box mb={2}>
      <Box display="flex" flexWrap="wrap" justifyContent="space-between" alignItems="baseline" mb={2}>
        <Typography variant="h3" component="h2">
          {t('title')}
        </Typography>
        <Typography>
          {t('summary', {
            checked: dates.filter((date) => isChecked(date, toggled)).length,
            total: dates.length,
          })}
        </Typography>
      </Box>

      {(isAdditionLocked || isTurnsNoticeShown) && (
        <Alert severity="info" variant="standard" sx={{ mb: 2 }}>
          {isAdditionLocked && <div>{t('additionLocked')}</div>}
          {isTurnsNoticeShown && <div>{t('turnsLocked', { count: catalog.alternatingSubscriptionsCount })}</div>}
        </Alert>
      )}
      {dates.length === 0 && <Typography gutterBottom>{t('noDistribution')}</Typography>}

      {upcoming.some(({ lock }) => !lock) && (
        <Box display="flex" flexWrap="wrap" alignItems="center" gap={1} mb={2} role="group" aria-label={t('patternsLabel')}>
          {(isAdditionLocked ? REMOVAL_PATTERNS : PATTERNS).map((pattern) => (
            <Button
              key={pattern}
              size="small"
              variant="outlined"
              disabled={isSaving}
              onClick={() => change(applyPattern(upcoming, toggled, pattern, now))}
            >
              {t(`patterns.${pattern}`)}
            </Button>
          ))}
          {!isAdditionLocked && (
            <IntervalSelector
              dates={upcoming.filter(({ distributionId, lock }) => !lock || distributionId !== null)}
              disabled={isSaving}
              onApply={(first, weeks) => change(applyInterval(upcoming, toggled, first, weeks, now))}
            />
          )}
        </Box>
      )}

      {past.length > 0 && (
        <Box mb={2}>
          <Button size="small" aria-expanded={isPastOpen} onClick={() => setIsPastOpen(!isPastOpen)}>
            {t(isPastOpen ? 'hidePast' : 'showPast', { total: past.length })}
          </Button>
          <Collapse in={isPastOpen} unmountOnExit>
            {renderMonths(past)}
          </Collapse>
        </Box>
      )}
      {renderMonths(upcoming)}

      <Box aria-live="polite">
        {isSaved && <Alert severity="success">{t('saved')}</Alert>}
        {saveError && <ApolloErrorAlert error={saveError} />}
      </Box>

      {hasChanges && (
        <Paper
          elevation={4}
          sx={{
            position: 'sticky',
            // au-dessus du bandeau des instances de test de camap-hx
            bottom: 'var(--bottom-banner-height, 0px)',
            zIndex: 1,
            p: 2,
            display: 'flex',
            flexWrap: 'wrap',
            gap: 1,
            alignItems: 'center',
          }}
        >
          <Typography flexGrow={1}>
            {t('changes', { added: added.length, removed: removed.length })}
          </Typography>
          <Box display="flex" gap={1}>
            <Button variant="outlined" disabled={isSaving} onClick={() => change(NO_CHANGE)}>
              {t('cancel')}
            </Button>
            <Button variant="contained" disabled={isSaving} onClick={() => setIsConfirming(true)}>
              {t('save')}
            </Button>
          </Box>
        </Paper>
      )}

      <Alert severity="info" variant="standard" sx={{ mt: 2 }}>
        {t('createHelp')} <Link href="/distribution">{t('createLink')}</Link>.
        {catalog.contact && (
          <>
            {' '}
            {t('contactHelp')} <Link href={`mailto:${catalog.contact.email}`}>{catalog.contact.name}</Link>.
          </>
        )}
      </Alert>

      {isConfirming && (
        <ConfirmChangesDialog
          catalog={catalog}
          remaining={dates.filter((date) => isChecked(date, toggled))}
          added={added}
          removed={removed}
          onCancel={() => setIsConfirming(false)}
          onConfirm={onConfirm}
        />
      )}
    </Box>
  );
};

export default CatalogDistributions;
