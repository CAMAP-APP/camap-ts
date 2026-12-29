import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { Accordion, AccordionDetails, AccordionSummary, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import { readEndedContractsView, saveEndedContractsView } from './ended-contracts-url';
import EndedContractsList, { EndedContractsListProps } from './EndedContractsList';

/** Contrats terminés d'un membre : repliés, et chargés seulement à l'ouverture */
const EndedContracts = (props: Omit<EndedContractsListProps, 'restoredView'>) => {
  const { t } = useCamapTranslation({ t: 'my-contracts' });
  const [restoredView, setRestoredView] = React.useState(readEndedContractsView);
  const [expanded, setExpanded] = React.useState(restoredView !== null);

  const onExpandedChange = (_: React.SyntheticEvent, isExpanded: boolean) => {
    setExpanded(isExpanded);
    if (isExpanded) return;
    setRestoredView(null);
    saveEndedContractsView(null);
  };

  return (
    <Accordion
      disableGutters
      expanded={expanded}
      onChange={onExpandedChange}
      TransitionProps={{ mountOnEnter: true, unmountOnExit: true }}
    >
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography variant="h4" component="h2">
          {t('endedTitle')}
        </Typography>
      </AccordionSummary>
      <AccordionDetails>
        <EndedContractsList {...props} restoredView={restoredView} />
      </AccordionDetails>
    </Accordion>
  );
};

export default EndedContracts;
