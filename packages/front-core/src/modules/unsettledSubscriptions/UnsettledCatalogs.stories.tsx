import { Box } from '@mui/material';
import { Meta } from '@storybook/react';
import React from 'react';
import withApollo from '../../lib/withApollo';
import UnsettledCatalogs, { UnsettledCatalogsProps } from './UnsettledCatalogs.module';

export const Default = withApollo((props: UnsettledCatalogsProps) => <UnsettledCatalogs {...props} />);

export default {
  title: 'modules/UnsettledCatalogs',
  component: UnsettledCatalogs,
  decorators: [
    (Story: React.ComponentType<{}>) => (
      <Box p={2}>
        <Story />
      </Box>
    ),
  ],
  args: { groupId: 1 },
} as Meta;
