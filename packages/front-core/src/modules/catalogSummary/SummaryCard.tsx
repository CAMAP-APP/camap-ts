import { Paper, Typography } from '@mui/material';
import React from 'react';

interface SummaryCardProps {
  title: string;
  children: React.ReactNode;
}

const SummaryCard = ({ title, children }: SummaryCardProps) => (
  <Paper variant="outlined" sx={{ p: 2 }}>
    <Typography variant="h4" component="h3" gutterBottom>
      {title}
    </Typography>
    {children}
  </Paper>
);

export default SummaryCard;
