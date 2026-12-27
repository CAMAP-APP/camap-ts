import Block from '@components/utils/Block/Block';
import { MyContractsQuery } from '@gql';
import { List, ListItem, ListItemText } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';

type Right = MyContractsQuery['myContracts']['rights'][number];

const getLabelKey = ({ right, catalogId, catalogName }: Right): string => {
  if (right !== 'ContractAdmin') return `rights.${right}`;
  if (!catalogId) return 'rights.allCatalogs';
  return catalogName ? 'rights.catalog' : 'rights.deletedCatalog';
};

/** Droits de gestion du membre dans le groupe : rien pour un membre sans droit */
const RightsBlock = ({ rights }: { rights: Right[] }) => {
  const { t } = useCamapTranslation({ t: 'my-contracts' });
  if (rights.length === 0) return null;

  return (
    <Block title={t('rights.title')}>
      <List dense disablePadding>
        {rights.map((right) => (
          <ListItem key={`${right.right}-${right.catalogId ?? 'all'}`} disableGutters>
            <ListItemText primary={t(getLabelKey(right), { name: right.catalogName })} />
          </ListItem>
        ))}
      </List>
    </Block>
  );
};

export default RightsBlock;
