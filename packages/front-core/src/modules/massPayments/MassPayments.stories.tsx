import { Box } from '@mui/material';
import { Meta } from '@storybook/react';
import React from 'react';
import withApollo from '../../lib/withApollo';
import MassPayments, { MassPaymentsProps } from './MassPayments.module';

export const Default = withApollo((props: MassPaymentsProps) => <MassPayments {...props} />);

export default {
  title: 'modules/MassPayments',
  component: MassPayments,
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
