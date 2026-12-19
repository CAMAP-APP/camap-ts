import { Box, Checkbox, FormControlLabel } from '@mui/material';
import React from 'react';
import { useCamapTranslation } from '../../../utils/hooks/use-camap-translation';

export interface ShowPhonesFormatOptionProps {
  value: boolean;
  onChange: (value: boolean) => void;
}

export const ShowPhonesFormatOption = ({
  value,
  onChange,
}: ShowPhonesFormatOptionProps) => {
  const { t } = useCamapTranslation({
    tAL: 'attendance',
  });

  return (
    <Box display="flex" mb={1}>
      <FormControlLabel
        control={
          <Checkbox
            name="show-phones"
            checked={value}
            onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
              onChange(event.target.checked);
            }}
          />
        }
        label={`${t('format.showPhones.label')}`}
      />
    </Box>
  );
};

export default ShowPhonesFormatOption;
