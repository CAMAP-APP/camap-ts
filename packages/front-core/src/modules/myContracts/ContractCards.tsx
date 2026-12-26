import { Box } from '@mui/material';
import React from 'react';
import ContractCard, { MyContract } from './ContractCard';

interface Props {
  contracts: MyContract[];
  /** Remplace le lien vers la page de détail du membre */
  onOpen?: (contract: MyContract) => void;
}

/** Boîtes des contrats, sur deux colonnes si l'écran le permet */
const ContractCards = ({ contracts, onOpen }: Props) => (
  <Box display="grid" gap={1.5} gridTemplateColumns={{ xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }}>
    {contracts.map((contract) => (
      <ContractCard key={contract.id} contract={contract} onOpen={onOpen && (() => onOpen(contract))} />
    ))}
  </Box>
);

export default ContractCards;
