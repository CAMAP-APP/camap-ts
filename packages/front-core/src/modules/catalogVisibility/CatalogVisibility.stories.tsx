import { Box } from '@mui/material';
import { Meta } from '@storybook/react';
import React from 'react';
import withApollo from '../../lib/withApollo';
import CatalogVisibility, { CatalogVisibilityProps } from './CatalogVisibility.module';

export const Default = withApollo((props: CatalogVisibilityProps) => <CatalogVisibility {...props} />);

export default {
  title: 'modules/CatalogVisibility',
  component: CatalogVisibility,
  decorators: [
    (Story: React.ComponentType<{}>) => (
      <Box p={2}>
        <Story />
      </Box>
    ),
  ],
  args: {
    catalogId: 1,
  },
} as Meta;
