import { GroupPlaceFragment } from '@gql';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';

interface DeletePlaceDialogProps {
  place: GroupPlaceFragment;
  /** Autres lieux du groupe */
  otherPlaces: GroupPlaceFragment[];
  onCancel: () => void;
  onConfirm: (moveToPlaceId: number | null) => void;
}

/** Un lieu utilisé par des distributions n'est supprimé qu'après leur déplacement vers un autre lieu. */
const DeletePlaceDialog = ({ place, otherPlaces, onCancel, onConfirm }: DeletePlaceDialogProps) => {
  const { t } = useCamapTranslation({ t: 'group-places' });
  const [targetId, setTargetId] = React.useState('');
  const { name, isDeletable, distributionsCount: count, upcomingDistributionsCount: upcoming } = place;
  const canMove = otherPlaces.length > 0;

  return (
    <Dialog open onClose={onCancel} fullWidth maxWidth="sm" aria-labelledby="delete-place-title">
      <DialogTitle id="delete-place-title">{t('deleteTitle')}</DialogTitle>
      <DialogContent>
        {isDeletable ? (
          <Typography>{t('deleteMessage', { name })}</Typography>
        ) : (
          <>
            <Alert severity="warning" sx={{ mb: 2 }}>
              {t('usedMessage', { name, total: count, upcoming })}{' '}
              {t(canMove ? 'moveMessage' : 'noOtherPlace')}
            </Alert>
            {canMove && (
              <TextField
                select
                fullWidth
                required
                id="delete-place-target"
                label={t('moveTo')}
                value={targetId}
                onChange={(event) => setTargetId(event.target.value)}
                sx={{ mt: 1 }}
              >
                {otherPlaces.map((other) => (
                  <MenuItem key={other.id} value={String(other.id)}>
                    {other.name} ({other.city})
                  </MenuItem>
                ))}
              </TextField>
            )}
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" onClick={onCancel}>
          {t('cancel')}
        </Button>
        {(isDeletable || canMove) && (
          <Button
            variant="contained"
            color="error"
            disabled={!isDeletable && !targetId}
            onClick={() => onConfirm(isDeletable ? null : Number(targetId))}
          >
            {t(isDeletable ? 'delete' : 'moveAndDelete')}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default DeletePlaceDialog;
