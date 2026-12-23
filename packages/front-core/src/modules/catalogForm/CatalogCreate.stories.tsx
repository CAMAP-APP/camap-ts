import { Box } from '@mui/material';
import { Meta } from '@storybook/react';
import React from 'react';
import withApollo from '../../lib/withApollo';
import CatalogCreate, { CatalogCreateProps } from './CatalogCreate.module';

export const Default = withApollo((props: CatalogCreateProps) => <CatalogCreate {...props} />);

export default {
  title: 'modules/CatalogCreate',
  component: CatalogCreate,
  decorators: [
    (Story: React.ComponentType<{}>) => (
      <Box p={2}>
        <Story />
      </Box>
    ),
  ],
  args: {
    groupId: 1, vendorId: 1, type: 1,
  },
} as Meta;
