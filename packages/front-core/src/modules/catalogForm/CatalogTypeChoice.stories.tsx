import { Box } from '@mui/material';
import { Meta } from '@storybook/react';
import React from 'react';
import withApollo from '../../lib/withApollo';
import CatalogTypeChoice, { CatalogTypeChoiceProps } from './CatalogTypeChoice.module';

export const Default = withApollo((props: CatalogTypeChoiceProps) => <CatalogTypeChoice {...props} />);

export default {
  title: 'modules/CatalogTypeChoice',
  component: CatalogTypeChoice,
  decorators: [
    (Story: React.ComponentType<{}>) => (
      <Box p={2}>
        <Story />
      </Box>
    ),
  ],
  args: {
    vendorId: 1,
  },
} as Meta;
