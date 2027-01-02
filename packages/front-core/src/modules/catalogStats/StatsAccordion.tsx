import CamapIcon, { CamapIconId } from '@components/utils/CamapIcon';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { Accordion, AccordionDetails, AccordionSummary, Box, Button, Typography } from '@mui/material';
import React from 'react';

interface StatsAccordionProps {
  title: string;
  exportLabel: string;
  /** Absent quand il n'y a rien à exporter */
  onExport?: () => void;
  defaultExpanded?: boolean;
  children: React.ReactNode;
}

const StatsAccordion = ({ title, exportLabel, onExport, defaultExpanded, children }: StatsAccordionProps) => (
  <Accordion
    variant="outlined"
    disableGutters
    defaultExpanded={defaultExpanded}
    TransitionProps={{ mountOnEnter: true, unmountOnExit: true }}
  >
    <AccordionSummary expandIcon={<ExpandMoreIcon />}>
      <Typography variant="h4" component="h3">
        {title}
      </Typography>
    </AccordionSummary>
    <AccordionDetails>
      {children}
      {onExport && (
        <Box mt={2}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<CamapIcon id={CamapIconId.download} />}
            onClick={onExport}
          >
            {exportLabel}
          </Button>
        </Box>
      )}
    </AccordionDetails>
  </Accordion>
);

export default StatsAccordion;
