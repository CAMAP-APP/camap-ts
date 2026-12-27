import Block from '@components/utils/Block/Block';
import { MyContractsQuery } from '@gql';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import { List, ListItem, ListItemIcon, ListItemText } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';

const NOTIFICATIONS = ['hasEmailNotif4h', 'hasEmailNotif24h', 'hasEmailNotifOuverture'] as const;

/** Récapitulatif des notifications du membre, activées ou non */
const NotificationsBlock = ({ notifications }: Pick<MyContractsQuery['me'], 'notifications'>) => {
  const { t, tAccount } = useCamapTranslation({ t: 'my-contracts', tAccount: 'users/account' });

  return (
    <Block title={tAccount('notifications')}>
      <List dense disablePadding>
        {NOTIFICATIONS.map((name) => {
          const Icon = notifications[name] ? CheckIcon : CloseIcon;
          return (
            <ListItem key={name} disableGutters>
              <ListItemIcon sx={{ minWidth: 32 }}>
                <Icon
                  fontSize="small"
                  color={notifications[name] ? 'success' : 'disabled'}
                  titleAccess={t(notifications[name] ? 'notificationOn' : 'notificationOff')}
                />
              </ListItemIcon>
              <ListItemText primary={tAccount(name)} />
            </ListItem>
          );
        })}
      </List>
    </Block>
  );
};

export default NotificationsBlock;
