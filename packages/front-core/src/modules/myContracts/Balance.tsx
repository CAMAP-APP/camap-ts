import { Typography, TypographyProps } from '@mui/material';
import { formatCurrency } from 'camap-common';
import React from 'react';

interface Props {
  amount: number;
  variant?: TypographyProps['variant'];
}

const Balance = ({ amount, variant = 'body1' }: Props) => (
  <Typography
    component="span"
    variant={variant}
    sx={{ color: amount < 0 ? 'error.main' : 'success.main', fontWeight: 'bold', whiteSpace: 'nowrap' }}
  >
    {formatCurrency(amount)}
  </Typography>
);

export default Balance;
