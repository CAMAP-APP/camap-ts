import { isLocationReliable, LOCATION_MESSAGES } from '@components/map/addressPosition.utils';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { CreateGroupResult, useCreateGroupMutation } from '@gql';
import { LoadingButton } from '@mui/lab';
import { Alert, Box, Button, TextField, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { Form, Formik } from 'formik';
import React from 'react';
import PlaceFields from '../groupPlaces/PlaceFields';
import {
  getCreatedGroupUrl,
  GROUP_NAME_MAX_LENGTH,
  GroupCreateValues,
  groupCreateSchema,
  INITIAL_VALUES,
  openPage,
  toCreateGroupInput,
} from './groupCreate.utils';

/** Création d'un groupe et de son premier lieu de distribution, par un super administrateur */
const GroupCreate = () => {
  const { t, tPosition } = useCamapTranslation({ t: 'group-create', tPosition: 'address-position' });
  // l'erreur est affichée depuis `error`, onError évite un rejet non traité
  const [createGroup, { error }] = useCreateGroupMutation({ onError: () => undefined });
  const [created, setCreated] = React.useState<Pick<CreateGroupResult, 'groupId' | 'location'> | null>(null);

  const onSubmit = async (values: GroupCreateValues): Promise<void> => {
    const { data } = await createGroup({ variables: { input: toCreateGroupInput(values) } });
    if (!data) return;
    setCreated(data.createGroup);
    const { groupId, location } = data.createGroup;
    if (isLocationReliable(location)) openPage(getCreatedGroupUrl(groupId));
  };

  // le groupe existe : la position de son lieu se corrige ensuite, dans la page des lieux
  if (created && !isLocationReliable(created.location)) {
    return (
      <Box maxWidth={1000} mx="auto" mb={4}>
        <Alert severity="warning" sx={{ mb: 2 }}>
          {t('created')} {tPosition(LOCATION_MESSAGES[created.location] ?? '')} {t('correctPosition')}
        </Alert>
        <Button variant="contained" href={getCreatedGroupUrl(created.groupId)}>
          {t('open')}
        </Button>
      </Box>
    );
  }

  return (
    <Formik initialValues={INITIAL_VALUES} validationSchema={groupCreateSchema} onSubmit={onSubmit}>
      {({ isSubmitting, getFieldProps, touched, errors }) => {
        const nameError = touched.groupName ? errors.groupName : undefined;
        return (
          <Box component={Form} noValidate maxWidth={1000} mx="auto" mb={4}>
            <Typography variant="h3" component="h1" gutterBottom>
              {t('title')}
            </Typography>
            <TextField
              {...getFieldProps('groupName')}
              id="group-name"
              label={t('groupName')}
              required
              fullWidth
              error={!!nameError}
              helperText={nameError && t(nameError)}
              inputProps={{ maxLength: GROUP_NAME_MAX_LENGTH }}
              sx={{ mt: 1 }}
            />

            <Typography variant="h4" component="h2" sx={{ mt: 3 }} gutterBottom>
              {t('place')}
            </Typography>
            <Typography sx={{ mb: 2 }}>{t('placeHelp')}</Typography>
            <PlaceFields nameLabel={t('placeName')} />

            {error && (
              <Box mt={2}>
                <ApolloErrorAlert error={error} />
              </Box>
            )}
            <LoadingButton type="submit" variant="contained" loading={isSubmitting || !!created} sx={{ mt: 2 }}>
              {t('create')}
            </LoadingButton>
          </Box>
        );
      }}
    </Formik>
  );
};

export default GroupCreate;
