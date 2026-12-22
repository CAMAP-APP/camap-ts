import { Box, Checkbox, FormControlLabel } from '@mui/material';
import React from 'react';
import { useCamapTranslation } from '../../../utils/hooks/use-camap-translation';

export interface ShowProductsSummaryFormatOptionProps {
  value: boolean;
  onChange: (value: boolean) => void;
}

export const ShowProductsSummaryFormatOption = ({
  value,
  onChange,
}: ShowProductsSummaryFormatOptionProps) => {
  const { t } = useCamapTranslation({
    tAL: 'attendance',
  });

  return (
    <Box display="flex" mt={1}>
      <FormControlLabel
        control={
          <Checkbox
            name="show-products-summary"
            checked={value}
            onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
              onChange(event.target.checked);
            }}
          />
        }
        label={`${t('format.productsSummary.label')}`}
      />
    </Box>
  );
};

export default ShowProductsSummaryFormatOption;
