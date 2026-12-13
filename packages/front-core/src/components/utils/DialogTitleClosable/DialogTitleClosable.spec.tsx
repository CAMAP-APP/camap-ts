import React from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { Typography } from '@mui/material';
import Component from './DialogTitleClosable';

describe('Components/utils/DialogTitleClosable', () => {
  afterEach(cleanup);

  it('should return a h2', () => {
    const title = 'A title';
    const { getByRole } = render(<Component>{title}</Component>);
    getByRole('heading', { level: 2, name: title });
  });

  it('should return a h4', () => {
    const title = 'A title';
    const { getByText } = render(
      <Component>
        <Typography variant="h4">{title}</Typography>
      </Component>,
    );
    getByText(title, { selector: 'h4' });
  });

  it('should return an action', () => {
    const onClose = jest.fn();
    const title = 'A title';
    const { container } = render(<Component onClose={onClose}>{title}</Component>);
    const buttonList = container.querySelectorAll('button[type=button]');
    expect(buttonList.length).toBe(1);
    fireEvent.click(buttonList[0]);
    expect(onClose).toBeCalled();
  });
});
