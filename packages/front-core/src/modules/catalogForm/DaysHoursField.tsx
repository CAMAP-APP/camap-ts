import { FormControl, FormHelperText, FormLabel, Stack, TextField } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import { DaysHours, joinHours, splitHours } from './catalogForm.utils';

interface Props {
  id: string;
  label: string;
  helperText: string;
  /** Durée totale en heures, null si vide */
  value: number | null;
  onChange: (totalHours: number | null) => void;
}

const parseCount = (value: string): number | null => (/^\d+$/.test(value) ? Number(value) : null);

/** Saisie d'un délai en jours et heures, enregistré en heures */
const DaysHoursField = ({ id, label, helperText, value, onChange }: Props) => {
  const { t } = useCamapTranslation({ t: 'catalog-form' });
  // garde la saisie telle quelle : « 36 heures » ne devient pas « 1 jour 12 heures » pendant la frappe
  const [parts, setParts] = React.useState<DaysHours>(() => splitHours(value));

  React.useEffect(() => {
    setParts((current) => (joinHours(current) === value ? current : splitHours(value)));
  }, [value]);

  const onPartChange = (part: keyof DaysHours) => (event: React.ChangeEvent<HTMLInputElement>) => {
    const newParts = { ...parts, [part]: parseCount(event.target.value) };
    setParts(newParts);
    onChange(joinHours(newParts));
  };

  return (
    <FormControl component="fieldset" fullWidth>
      <FormLabel component="legend" sx={{ mb: 1.5 }}>
        {label}
      </FormLabel>
      <Stack direction="row" spacing={2}>
        {(['days', 'hours'] as const).map((part) => (
          <TextField
            key={part}
            id={`${id}-${part}`}
            type="number"
            label={t(part)}
            value={parts[part] ?? ''}
            onChange={onPartChange(part)}
            inputProps={{ min: 0, step: 1, 'aria-describedby': `${id}-helper` }}
            sx={{ width: 120 }}
          />
        ))}
      </Stack>
      <FormHelperText id={`${id}-helper`} sx={{ mx: 0 }}>
        {helperText}
      </FormHelperText>
    </FormControl>
  );
};

export default DaysHoursField;
