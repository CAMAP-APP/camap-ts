import CamapIcon, { CamapIconId } from '@components/utils/CamapIcon';
import { MyContractFieldsFragment } from '@gql';
import { ChevronRight } from '@mui/icons-material';
import { Avatar, Box, Card, CardActionArea, Typography } from '@mui/material';
import { formatUserName } from '@utils/fomat';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import ContractBalance from './ContractBalance';

export type MyContract = MyContractFieldsFragment;

interface Props {
  contract: MyContract;
  /** Fiche d'un membre, vue par un gestionnaire : remplace le lien vers la page de détail du membre */
  onOpen?: () => void;
}

const LOGO_SIZE = 56;

/** Petite boîte cliquable, comme celles des contrats ouverts de la page d'accueil */
const ContractCard = ({ contract, onOpen }: Props) => {
  const { t } = useCamapTranslation({ t: 'my-contracts' });
  const { id, catalogId, catalogName, vendorName, vendorImage, isConstantOrders, isHolder, isSplit, canMoveAbsences } = contract;
  const otherMember = isHolder ? contract.user2 : contract.user;
  const shareLabel = onOpen ? 'memberShareBalance' : 'shareBalance';
  const balanceLabel = isSplit ? shareLabel : 'balance';
  // le second membre peut aussi avoir sa propre souscription au même catalogue : la sienne serait affichée
  const href = `/subscriptions/contract/${catalogId}${isHolder ? '' : `/${id}`}`;

  return (
    <Card variant="outlined" sx={{ borderRadius: 2 }}>
      <CardActionArea
        {...(onOpen ? { onClick: onOpen } : { href })}
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 1.5, p: 1, height: '100%' }}
      >
        <Avatar
          variant="rounded"
          src={vendorImage ?? undefined}
          alt=""
          sx={{ width: LOGO_SIZE, height: LOGO_SIZE, bgcolor: 'action.selected', color: 'text.secondary' }}
        >
          <CamapIcon id={isConstantOrders ? CamapIconId.constOrders : CamapIconId.varOrders} />
        </Avatar>
        <Box flexGrow={1} minWidth={0}>
          <Typography lineHeight={1.3}>{catalogName}</Typography>
          <Typography variant="body2" color="text.secondary">
            {vendorName}
          </Typography>
          {otherMember && (
            <Typography variant="body2" color="text.secondary">
              {t('alternatedWith', { name: formatUserName(otherMember) })}
            </Typography>
          )}
        </Box>
        <Box textAlign="right" flexShrink={0}>
          <Typography variant="caption" component="div" color="text.secondary">
            {t(balanceLabel)}
          </Typography>
          <ContractBalance contract={contract} />
          {(onOpen || canMoveAbsences) && (
            <Typography variant="body2" color="primary">
              {t(onOpen ? 'details' : 'absences')}
            </Typography>
          )}
        </Box>
        <ChevronRight color="action" />
      </CardActionArea>
    </Card>
  );
};

export default ContractCard;
