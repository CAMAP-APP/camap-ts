import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { Accordion, AccordionDetails, AccordionSummary, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import EndedContractsList, { EndedContractsListProps } from './EndedContractsList';

/** Contrats terminés d'un membre : repliés, et chargés seulement à l'ouverture */
const EndedContracts = (props: EndedContractsListProps) => {
  const { t } = useCamapTranslation({ t: 'my-contracts' });

  return (
    <Accordion disableGutters TransitionProps={{ mountOnEnter: true }}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography variant="h4" component="h2">
          {t('endedTitle')}
        </Typography>
      </AccordionSummary>
      <AccordionDetails>
        <EndedContractsList {...props} />
      </AccordionDetails>
    </Accordion>
  );
};

export default EndedContracts;
