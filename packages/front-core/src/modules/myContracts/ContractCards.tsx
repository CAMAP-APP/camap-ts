import { Box } from '@mui/material';
import React from 'react';
import ContractCard, { ContractCardProps, MyContract } from './ContractCard';

interface Props extends Pick<ContractCardProps, 'isOwnPage'> {
  contracts: MyContract[];
  /** Remplace le lien vers la page de détail du membre */
  onOpen?: (contract: MyContract) => void;
  /** Contrats terminés */
  getEnded?: (contract: MyContract) => ContractCardProps['ended'];
}

/** Boîtes des contrats, sur deux colonnes si l'écran le permet */
const ContractCards = ({ contracts, isOwnPage, onOpen, getEnded }: Props) => (
  <Box display="grid" gap={1.5} gridTemplateColumns={{ xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }}>
    {contracts.map((contract) => (
      <ContractCard
        key={contract.id}
        contract={contract}
        isOwnPage={isOwnPage}
        onOpen={onOpen && (() => onOpen(contract))}
        ended={getEnded?.(contract)}
      />
    ))}
  </Box>
);

export default ContractCards;
