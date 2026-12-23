import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useGetVendorProfessionsQuery, useSearchVendorsLazyQuery } from '@gql';
import AddIcon from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import { LoadingButton } from '@mui/lab';
import { Alert, Box, Button, Grid, MenuItem, TextField, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { isCompanyNumberOfWrongLength, normalizeSiret } from 'camap-common';
import { Form, Formik } from 'formik';
import React from 'react';
import { getCreateVendorUrl, VENDOR_SEARCH_LIMIT } from './vendorSearch.utils';
import VendorSearchResultCard from './VendorSearchResultCard';

export interface VendorSearchProps {
  groupId: number;
}

interface VendorSearchValues {
  search: string;
  /** '' = toutes les professions */
  profession: number | '';
}

const INITIAL_VALUES: VendorSearchValues = { search: '', profession: '' };

/** Première étape de la création d'un catalogue : trouver le producteur, pour éviter les doublons */
const VendorSearch = ({ groupId }: VendorSearchProps) => {
  // vendorDashboard est chargé d'avance pour VendorSearchResultCard : sinon l'écran serait vidé (Suspense) aux premiers résultats
  const { t } = useCamapTranslation({ t: 'vendor-search', tVendorDash: 'vendorDashboard' });
  const { data: professionsData, error: professionsError } = useGetVendorProfessionsQuery();
  const [searchVendors, { data, loading, error, called, variables }] = useSearchVendorsLazyQuery({
    fetchPolicy: 'network-only',
  });

  // recherche refusée : SIREN ou SIRET incomplet, ou trop long
  const [rejectedSearch, setRejectedSearch] = React.useState<string | null>(null);

  const onSubmit = async ({ search, profession }: VendorSearchValues): Promise<void> => {
    if (isCompanyNumberOfWrongLength(normalizeSiret(search))) {
      setRejectedSearch(search);
      return;
    }
    setRejectedSearch(null);
    await searchVendors({
      variables: { groupId, search: search.trim(), profession: profession === '' ? null : profession },
    });
  };

  const vendors = data?.searchVendors;
  const showResults = called && !loading && !error && rejectedSearch === null && vendors !== undefined;

  return (
    <Box maxWidth={1000} mx="auto" mb={4}>
      <Typography variant="h2" gutterBottom>
        {t('title')}
      </Typography>
      <Typography mb={3}>{t('intro')}</Typography>

      <Formik initialValues={INITIAL_VALUES} onSubmit={onSubmit}>
        {({ values, getFieldProps }) => (
          <Form>
            <Grid container spacing={2} alignItems="flex-start">
              <Grid item xs={12} md={6}>
                <TextField
                  {...getFieldProps('search')}
                  id="vendor-search-text"
                  label={t('searchLabel')}
                  error={values.search === rejectedSearch}
                  helperText={
                    values.search === rejectedSearch
                      ? t('wrongCompanyNumberLength', { digits: normalizeSiret(rejectedSearch).length })
                      : t('searchHelper')
                  }
                  autoFocus
                  fullWidth
                />
              </Grid>
              <Grid item xs={12} sm={8} md={4}>
                <TextField
                  {...getFieldProps('profession')}
                  id="vendor-search-profession"
                  label={t('professionLabel')}
                  select
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                  SelectProps={{ displayEmpty: true }}
                >
                  <MenuItem value="">{t('anyProfession')}</MenuItem>
                  {(professionsData?.getVendorProfessions ?? []).map(({ id, name }) => (
                    <MenuItem key={id} value={id}>
                      {name}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={4} md={2}>
                <LoadingButton
                  type="submit"
                  variant="contained"
                  size="large"
                  fullWidth
                  loading={loading}
                  loadingPosition="start"
                  startIcon={<SearchIcon />}
                  disabled={values.search.trim() === '' && values.profession === ''}
                >
                  {t('submit')}
                </LoadingButton>
              </Grid>
            </Grid>
          </Form>
        )}
      </Formik>

      {professionsError && (
        <Box mt={2}>
          <ApolloErrorAlert error={professionsError} />
        </Box>
      )}
      {error && (
        <Box mt={2}>
          <ApolloErrorAlert error={error} />
        </Box>
      )}

      {showResults && (
        <Box mt={4} aria-live="polite">
          {vendors.length === 0 ? (
            <Alert severity="info">{t('noResult')}</Alert>
          ) : (
            <>
              <Typography variant="h3">{t('resultsTitle')}</Typography>
              <Typography variant="body2" color="text.secondary" mb={2}>
                {t('resultsOrder')}
              </Typography>
              <Grid container spacing={2}>
                {vendors.map((vendor) => (
                  <Grid item xs={12} sm={6} md={4} key={vendor.id}>
                    <VendorSearchResultCard vendor={vendor} />
                  </Grid>
                ))}
              </Grid>
              {vendors.length === VENDOR_SEARCH_LIMIT && (
                <Alert severity="info" sx={{ mt: 2 }}>
                  {t('tooManyResults', { count: VENDOR_SEARCH_LIMIT })}
                </Alert>
              )}
            </>
          )}

          <Box mt={4} textAlign="center">
            <Typography mb={1}>{t('notFoundQuestion')}</Typography>
            <Button variant="outlined" startIcon={<AddIcon />} href={getCreateVendorUrl(variables?.search ?? '')}>
              {t('createVendor')}
            </Button>
          </Box>
        </Box>
      )}
    </Box>
  );
};

export default VendorSearch;
