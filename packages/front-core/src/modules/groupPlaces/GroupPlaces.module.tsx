import {
  getPosition,
  isLocationReliable,
  LOCATION_MESSAGES,
} from '@components/map/addressPosition.utils';
import CircularProgressBox from '@components/utils/CircularProgressBox';
import ConfirmDialog from '@components/utils/ConfirmDialog';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { GroupPlaceFragment, PlaceLocation, useDeletePlaceMutation, useGroupPlacesQuery } from '@gql';
import {
  Alert,
  AlertColor,
  Box,
  Button,
  Link,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import PlaceForm from './PlaceForm';

export interface GroupPlacesProps {
  groupId: number;
}

interface Message {
  severity: AlertColor;
  text: string;
}

const MAP_DOCUMENTATION_URL =
  'https://wiki.amap44.org/fr/app/admin-lieu#apparaitre-sur-la-carte-des-amap-utilisant-camap';

const formatPlaceAddress = ({ address1, address2, zipCode, city }: GroupPlaceFragment): string =>
  [address1, address2, `${zipCode} ${city}`].filter(Boolean).join(', ');

/** Lieux de distribution d'un groupe, pour ses administrateurs */
const GroupPlaces = ({ groupId }: GroupPlacesProps) => {
  const { t, tPosition } = useCamapTranslation({ t: 'group-places', tPosition: 'address-position' });
  const { data, error, refetch } = useGroupPlacesQuery({ variables: { groupId }, fetchPolicy: 'network-only' });
  // l'erreur est affichée depuis deleteError, onError évite un rejet non traité
  const [deletePlace, { error: deleteError, reset }] = useDeletePlaceMutation({ onError: () => undefined });
  const [edited, setEdited] = React.useState<GroupPlaceFragment | 'new' | null>(null);
  const [toDelete, setToDelete] = React.useState<GroupPlaceFragment | null>(null);
  const [message, setMessage] = React.useState<Message | null>(null);

  if (error) return <ApolloErrorAlert error={error} />;
  if (!data) return <CircularProgressBox />;

  // l'erreur éventuelle est affichée depuis la requête
  const reload = () => refetch().catch(() => undefined);

  const openForm = (place: GroupPlaceFragment | 'new') => {
    reset();
    setMessage(null);
    setEdited(place);
  };

  const onSaved = (location: PlaceLocation) => {
    const locationMessage = LOCATION_MESSAGES[location];
    setEdited(null);
    setMessage({
      severity: isLocationReliable(location) ? 'success' : 'warning',
      text: locationMessage ? `${t('saved')} ${tPosition(locationMessage)}` : t('saved'),
    });
    reload();
  };

  const onDelete = async (id: number): Promise<void> => {
    setToDelete(null);
    setMessage(null);
    const result = await deletePlace({ variables: { id } });
    if (result.data) setMessage({ severity: 'success', text: t('deleted') });
    // un refus vient d'une distribution ajoutée entre-temps : la liste n'est plus à jour
    reload();
  };

  if (edited) {
    return (
      <PlaceForm
        groupId={groupId}
        place={edited === 'new' ? undefined : edited}
        onSaved={onSaved}
        onCancel={() => setEdited(null)}
      />
    );
  }

  const places = data.groupPlaces;
  return (
    <Box mb={4}>
      <Typography variant="h3" component="h1" gutterBottom>
        {t('title')}
      </Typography>
      <Box aria-live="polite">
        {message && (
          <Alert severity={message.severity} sx={{ mb: 2 }}>
            {message.text}
          </Alert>
        )}
        {deleteError && <ApolloErrorAlert error={deleteError} />}
      </Box>
      <Alert severity="info" variant="standard" sx={{ mb: 2 }}>
        {t('help')}{' '}
        <Link href={MAP_DOCUMENTATION_URL} target="_blank" rel="noopener noreferrer">
          {t('documentation')}
        </Link>
      </Alert>

      {places.length === 0 ? (
        <Typography>{t('noPlace')}</Typography>
      ) : (
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>{t('name')}</TableCell>
                <TableCell>{t('address')}</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {places.map((place) => (
                <TableRow key={place.id}>
                  <TableCell>
                    <strong>{place.name}</strong>
                  </TableCell>
                  <TableCell>
                    {formatPlaceAddress(place)}
                    {!getPosition(place) && (
                      <Typography variant="body2" color="error">
                        {t('noPosition')}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell align="right">
                    <Box display="flex" gap={1} justifyContent="flex-end">
                      <Button size="small" variant="outlined" onClick={() => openForm(place)}>
                        {t('edit')}
                      </Button>
                      {place.isDeletable && (
                        <Button size="small" variant="outlined" color="error" onClick={() => setToDelete(place)}>
                          {t('delete')}
                        </Button>
                      )}
                    </Box>
                    {!place.isDeletable && <Typography variant="caption">{t('notDeletable')}</Typography>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <Box mt={2}>
        <Button variant="contained" onClick={() => openForm('new')}>
          {t('add')}
        </Button>
      </Box>

      {toDelete && (
        <ConfirmDialog
          open
          title={t('deleteTitle')}
          message={t('deleteMessage', { name: toDelete.name })}
          cancelButtonLabel={t('cancel')}
          confirmButtonLabel={t('delete')}
          onCancel={() => setToDelete(null)}
          onConfirm={() => onDelete(toDelete.id)}
        />
      )}
    </Box>
  );
};

export default GroupPlaces;
