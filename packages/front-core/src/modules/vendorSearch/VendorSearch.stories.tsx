import { Box } from '@mui/material';
import { Meta } from '@storybook/react';
import React from 'react';
import withApollo from '../../lib/withApollo';
import VendorSearch, { VendorSearchProps } from './VendorSearch.module';

export const Default = withApollo((props: VendorSearchProps) => <VendorSearch {...props} />);

export default {
  title: 'modules/VendorSearch',
  component: VendorSearch,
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
