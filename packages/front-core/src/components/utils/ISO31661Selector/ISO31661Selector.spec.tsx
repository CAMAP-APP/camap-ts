/* eslint-disable import/no-extraneous-dependencies */
import React from 'react';
import { act, cleanup, render, fireEvent } from '@testing-library/react';
import fetch from 'jest-fetch-mock';
import waait from 'waait';
import Component, { ISO31661SelectorProps, ISO_3166_1 } from './ISO31661Selector';
import { iso31661FrenchDatas } from './mock';
import withTestI18nMocker from '../../../../test/withTestI18nMocker';

fetch.enableMocks();
const Wrapped = withTestI18nMocker(Component);

type SelectorValue = ISO31661SelectorProps['value'];

/**
 * The selector is controlled: as in the forms (Formik), the parent keeps the value
 * and gives it back through `value`.
 */
const ControlledSelector = ({
  initialValue = '',
  format,
  onChange,
}: {
  initialValue?: SelectorValue;
  format?: ISO31661SelectorProps['format'];
  onChange: (value: SelectorValue | null) => void;
}) => {
  const [value, setValue] = React.useState<SelectorValue>(initialValue);
  return (
    <Wrapped
      value={value}
      format={format}
      textFieldProps={{ inputProps: { 'data-testid': 'input' } }}
      onChange={(newValue) => {
        setValue(newValue ?? '');
        onChange(newValue);
      }}
    />
  );
};

describe('ISO31661Selector', () => {
  beforeEach(() => {
    fetch.resetMocks();
  });
  afterEach(cleanup);

  const france = iso31661FrenchDatas.find((d) => d.id === 250) as ISO_3166_1;

  const renderLoaded = async (props: React.ComponentProps<typeof ControlledSelector>) => {
    fetch.mockResponse(JSON.stringify(iso31661FrenchDatas));
    const utils = render(<ControlledSelector {...props} />);
    await waitForFetch();
    return { ...utils, input: utils.getByTestId('input') as HTMLInputElement };
  };

  /** Let the mocked fetch resolve: the resulting state updates must happen inside act */
  const waitForFetch = () =>
    act(async () => {
      await waait(0);
    });

  /** Type as a user: without focus, the Autocomplete (MUI v5) resets the typed text */
  const type = (input: HTMLInputElement, text: string) => {
    act(() => {
      input.focus();
    });
    fireEvent.change(input, { target: { value: text } });
  };

  it('should display loader', async () => {
    fetch.mockResponse(JSON.stringify(iso31661FrenchDatas));
    const { getByRole } = render(<ControlledSelector onChange={() => {}} />);
    getByRole('progressbar');
    await waitForFetch();
  });

  it('should display error', async () => {
    fetch.mockRejectOnce(new Error('Error'));
    const { getByRole, getByText } = render(<ControlledSelector onChange={() => {}} />);
    await waitForFetch();
    getByRole('alert');
    getByText('error');
  });

  it('should display 3 options', async () => {
    const { input, getAllByRole } = await renderLoaded({ onChange: () => {} });
    type(input, 'fra');
    // France, Polynésie française, Terres australes et antarctiques françaises
    expect(getAllByRole('option').length).toBe(3);
  });

  /**
   * VALUE
   */
  it.each([
    ['id', france.id],
    ['name', france.name],
    ['alpha2', france.alpha2],
    ['alpha3', france.alpha3],
    ['lowercase alpha2', france.alpha2.toLowerCase()],
  ])('should display the country of the value : %s', async (_label, initialValue) => {
    const { input } = await renderLoaded({ initialValue, onChange: () => {} });
    expect(input.value).toBe(france.name);
  });

  it('should display an empty input without value', async () => {
    const { input } = await renderLoaded({ onChange: () => {} });
    expect(input.value).toBe('');
  });

  /**
   * RESULTS
   */
  it.each([
    ['full-iso' as const, france],
    ['id' as const, france.id],
    ['name' as const, france.name],
    ['alpha2' as const, france.alpha2],
    ['alpha3' as const, france.alpha3],
  ])('should return %s', async (format, expected) => {
    const onChange = jest.fn();
    const { input, getAllByRole } = await renderLoaded({ format, onChange });
    type(input, 'fra');
    fireEvent.click(getAllByRole('option')[0]);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(expected);
    expect(input.value).toBe(france.name);
  });
});
