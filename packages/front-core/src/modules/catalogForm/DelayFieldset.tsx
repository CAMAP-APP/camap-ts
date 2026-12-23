import { FormControl, FormHelperText, FormLabel, Stack } from '@mui/material';
import React from 'react';

/** Largeur commune des nombres saisis dans un délai */
export const DELAY_INPUT_SX = { width: 120 };

interface Props {
  label: string;
  /** Aide ou erreur, à relier aux champs par `aria-describedby` */
  helperText: string;
  helperId: string;
  error?: boolean;
  children: React.ReactNode;
}

/** Présentation commune des délais : titre, champs courts côte à côte, puis aide */
const DelayFieldset = ({ label, helperText, helperId, error, children }: Props) => (
  <FormControl component="fieldset" fullWidth error={error}>
    <FormLabel component="legend" sx={{ mb: 1.5 }}>
      {label}
    </FormLabel>
    <Stack direction="row" spacing={2}>
      {children}
    </Stack>
    <FormHelperText id={helperId} sx={{ mx: 0 }}>
      {helperText}
    </FormHelperText>
  </FormControl>
);

export default DelayFieldset;
