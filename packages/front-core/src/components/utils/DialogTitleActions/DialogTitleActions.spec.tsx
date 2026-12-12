import React from 'react';
import { cleanup, render } from '@testing-library/react';
import { Typography, IconButton } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import userEvent from '@testing-library/user-event';
import Component from './DialogTitleActions';

describe('Components/utils/DialogTitleActions', () => {
  afterEach(cleanup);

  it('should return a h2', () => {
    const title = 'A title';
    const { getByRole } = render(<Component>{title}</Component>);
    getByRole('heading', { level: 2, name: title });
  });

  it('should return a h4', () => {
    const title = 'A title';
    const { getByText } = render(
      <Component disableTypography>
        <Typography variant="h4">{title}</Typography>
      </Component>,
    );
    getByText(title, { selector: 'h4' });
  });

  it('should return an action', () => {
    const actionCallback = jest.fn();
    const title = 'A title';
    const { container } = render(
      <Component
        actions={
          <IconButton onClick={actionCallback} size="large">
            <CloseIcon />
          </IconButton>
        }
      >
        {title}
      </Component>,
    );
    const buttonList = container.querySelectorAll('button[type=button]');
    expect(buttonList.length).toBe(1);
    userEvent.click(buttonList[0]);
    expect(actionCallback).toBeCalled();
  });

  it('should return 2 actions', () => {
    const title = 'A title';
    const { container } = render(
      <Component
        actions={
          <>
            <IconButton size="large">
              <CloseIcon />
            </IconButton>
            <IconButton size="large">
              <CloseIcon />
            </IconButton>
          </>
        }
      >
        {title}
      </Component>,
    );
    expect(container.querySelectorAll('button[type=button]').length).toBe(2);
  });
});
