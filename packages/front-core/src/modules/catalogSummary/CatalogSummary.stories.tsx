import { Box } from '@mui/material';
import { Meta } from '@storybook/react';
import React from 'react';
import withApollo from '../../lib/withApollo';
import CatalogSummary, { CatalogSummaryProps } from './CatalogSummary.module';

export const Default = withApollo((props: CatalogSummaryProps) => <CatalogSummary {...props} />);

export default {
  title: 'modules/CatalogSummary',
  component: CatalogSummary,
  decorators: [
    (Story: React.ComponentType<{}>) => (
      <Box p={2}>
        <Story />
      </Box>
    ),
  ],
  args: { catalogId: 1 },
} as Meta;
