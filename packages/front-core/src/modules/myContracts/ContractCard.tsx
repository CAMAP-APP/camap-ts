import CamapIcon, { CamapIconId } from '@components/utils/CamapIcon';
import { MyContractFieldsFragment } from '@gql';
import { ChevronRight } from '@mui/icons-material';
import { Avatar, Box, Card, CardActionArea, Link, Typography } from '@mui/material';
import { formatDateFr, formatUserName } from '@utils/fomat';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { parseISO } from 'date-fns';
import React from 'react';
import { ABSENCES_ANCHOR } from '../csaCatalog/absences-anchor';
import ContractBalance from './ContractBalance';

export type MyContract = MyContractFieldsFragment;

export interface ContractCardProps {
  contract: MyContract;
  /** Page personnelle du membre, et non sa fiche vue par un gestionnaire */
  isOwnPage?: boolean;
  /** Remplace le lien vers la page de détail du membre */
  onOpen?: () => void;
  /** Contrat terminé : sa période est affichée, et le lien vers ses paiements si l'utilisateur y a accès */
  ended?: { paymentsUrl: string | null };
}

const LOGO_SIZE = 56;

/** Petite boîte cliquable, comme celles des contrats ouverts de la page d'accueil */
const ContractCard = ({ contract, isOwnPage = false, onOpen, ended }: ContractCardProps) => {
  const { t } = useCamapTranslation({ t: 'my-contracts' });
  const { id, catalogId, catalogName, vendorName, vendorImage, isConstantOrders, isHolder, isSplit, canMoveAbsences } = contract;
  const otherMember = isHolder ? contract.user2 : contract.user;
  const shareLabel = isOwnPage ? 'shareBalance' : 'memberShareBalance';
  const balanceLabel = isSplit ? shareLabel : 'balance';
  // le second membre peut aussi avoir sa propre souscription au même catalogue : la sienne serait affichée
  const href = `/subscriptions/contract/${catalogId}${isHolder ? '' : `/${id}`}`;

  return (
    <Card variant="outlined" sx={{ borderRadius: 2, display: 'flex', flexDirection: 'column' }}>
      <CardActionArea
        {...(onOpen ? { onClick: onOpen } : { href })}
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 1.5, p: 1, flexGrow: 1 }}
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
          {ended && (
            <Typography variant="body2" color="text.secondary">
              {t('period', {
                startDate: formatDateFr(parseISO(contract.startDate)),
                endDate: formatDateFr(parseISO(contract.endDate)),
              })}
            </Typography>
          )}
        </Box>
        <Box textAlign="right" flexShrink={0}>
          <Typography variant="caption" component="div" color="text.secondary">
            {t(balanceLabel)}
          </Typography>
          <ContractBalance contract={contract} />
          {!isOwnPage && (
            <Typography variant="body2" color="primary">
              {t('details')}
            </Typography>
          )}
        </Box>
        <ChevronRight color="action" />
      </CardActionArea>
      {isOwnPage && canMoveAbsences && (
        <Box textAlign="right" px={1} pb={1}>
          <Link href={`${href}#${ABSENCES_ANCHOR}`} variant="body2">
            {t('absences')}
          </Link>
        </Box>
      )}
      {ended?.paymentsUrl && (
        <Box textAlign="right" px={1} pb={1}>
          <Link href={ended.paymentsUrl} variant="body2">
            {t('payments')}
          </Link>
        </Box>
      )}
    </Card>
  );
};

export default ContractCard;
