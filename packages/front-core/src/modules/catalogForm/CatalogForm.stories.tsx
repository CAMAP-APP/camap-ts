import { Box } from '@mui/material';
import { Meta } from '@storybook/react';
import React from 'react';
import withApollo from '../../lib/withApollo';
import CatalogForm, { CatalogFormProps } from './CatalogForm.module';

export const Default = withApollo((props: CatalogFormProps) => <CatalogForm {...props} />);

export default {
  title: 'modules/CatalogForm',
  component: CatalogForm,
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
