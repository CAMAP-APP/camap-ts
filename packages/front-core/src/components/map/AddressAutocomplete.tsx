import { SearchAddressesQuery, useSearchAddressesQuery } from '@gql';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import SearchIcon from '@mui/icons-material/Search';
import { Grid, InputAdornment, TextField } from '@mui/material';
import Autocomplete from '@mui/material/Autocomplete';
import match from 'autosuggest-highlight/match';
import parse from 'autosuggest-highlight/parse';
import React from 'react';
import { useTranslation } from 'react-i18next';

export type AddressSuggestion = SearchAddressesQuery['searchAddresses'][number];

interface AddressAutocompleteProps {
  /** Searched at once: its first result is chosen */
  initialValue?: string;
  label?: string;
  onChange: (suggestion: AddressSuggestion) => void;
}

const MIN_LENGTH = 3;
/** Pause while typing before a search, in milliseconds */
const TYPING_PAUSE = 300;

const AddressAutocomplete = ({ initialValue = '', label, onChange }: AddressAutocompleteProps) => {
  const { t } = useTranslation(['groupMap/default']);
  const [inputValue, setInputValue] = React.useState(initialValue);
  const [typed, setTyped] = React.useState(initialValue);
  const [search, setSearch] = React.useState(initialValue.trim());
  const isInitialSearch = React.useRef(initialValue !== '');

  React.useEffect(() => {
    const timeout = setTimeout(() => setSearch(typed.trim()), TYPING_PAUSE);
    return () => clearTimeout(timeout);
  }, [typed]);

  const isTooShort = typed.trim().length < MIN_LENGTH;
  const { data, previousData, loading, error } = useSearchAddressesQuery({
    variables: { search },
    skip: search.length < MIN_LENGTH,
  });
  const isSearching = loading || search !== typed.trim();
  // the previous suggestions stay while the next ones are loading
  const suggestions = (data ?? (isSearching ? previousData : undefined))?.searchAddresses ?? [];

  React.useEffect(() => {
    if (!isInitialSearch.current || !data) return;
    isInitialSearch.current = false;
    if (data.searchAddresses.length > 0) onChange(data.searchAddresses[0]);
  }, [data, onChange]);

  const getNoOptionsText = (): string => {
    if (isTooShort) return t('enterAddress');
    return t(error ? 'addressSearchUnavailable' : 'noAddressFound');
  };

  return (
    <Autocomplete<AddressSuggestion>
      options={isTooShort ? [] : suggestions}
      // the server already chose them: « st denis » must keep « Saint-Denis »
      filterOptions={(options) => options}
      getOptionLabel={(option) => option.label}
      isOptionEqualToValue={(option, value) => option.label === value.label}
      loading={isSearching && !isTooShort}
      loadingText={t('searchingAddress')}
      noOptionsText={getNoOptionsText()}
      forcePopupIcon={false}
      inputValue={inputValue}
      onInputChange={(_event, value, reason) => {
        // « reset » would erase the text when the field loses the focus
        if (reason === 'reset') return;
        isInitialSearch.current = false;
        setInputValue(value);
        setTyped(value);
      }}
      onChange={(_event, suggestion) => {
        if (!suggestion) return;
        setInputValue(suggestion.label);
        onChange(suggestion);
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          variant="outlined"
          InputProps={{
            ...params.InputProps,
            startAdornment: (
              <InputAdornment position="start" sx={{ ml: 1 }}>
                <SearchIcon color="primary" />
              </InputAdornment>
            ),
          }}
          sx={{
            '& .MuiOutlinedInput-notchedOutline': {
              borderWidth: 2,
              borderColor: 'primary.main',
            },
          }}
        />
      )}
      renderOption={(props, option) => (
        <Grid component="li" container {...props} key={option.label}>
          <Grid item>
            <LocationOnIcon sx={{ marginRight: 3, color: 'text.secondary' }} />
          </Grid>
          <Grid item xs>
            {parse(option.label, match(option.label, inputValue)).map((part, index) => (
              <span
                // eslint-disable-next-line react/no-array-index-key
                key={index}
                style={{ fontWeight: part.highlight ? 700 : 400 }}
              >
                {part.text}
              </span>
            ))}
          </Grid>
        </Grid>
      )}
    />
  );
};

export default AddressAutocomplete;
