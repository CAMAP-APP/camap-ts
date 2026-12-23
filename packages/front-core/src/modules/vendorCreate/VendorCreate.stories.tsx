import { Box } from '@mui/material';
import { Meta } from '@storybook/react';
import React from 'react';
import withApollo from '../../lib/withApollo';
import VendorCreate, { VendorCreateProps } from './VendorCreate.module';

export const Default = withApollo((props: VendorCreateProps) => <VendorCreate {...props} />);

export default {
  title: 'modules/VendorCreate',
  component: VendorCreate,
  decorators: [
    (Story: React.ComponentType<{}>) => (
      <Box p={2}>
        <Story />
      </Box>
    ),
  ],
  args: {
    groupId: 1,
  },
} as Meta;
