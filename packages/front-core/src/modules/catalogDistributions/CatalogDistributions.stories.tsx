import { Box } from '@mui/material';
import { Meta } from '@storybook/react';
import React from 'react';
import withApollo from '../../lib/withApollo';
import CatalogDistributions, { CatalogDistributionsProps } from './CatalogDistributions.module';

export const Default = withApollo((props: CatalogDistributionsProps) => <CatalogDistributions {...props} />);

export default {
  title: 'modules/CatalogDistributions',
  component: CatalogDistributions,
  decorators: [
    (Story: React.ComponentType<{}>) => (
      <Box p={2}>
        <Story />
      </Box>
    ),
  ],
  args: { catalogId: 1 },
} as Meta;
