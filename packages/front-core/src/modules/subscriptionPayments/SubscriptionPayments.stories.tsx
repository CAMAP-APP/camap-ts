import { Box } from '@mui/material';
import { Meta } from '@storybook/react';
import React from 'react';
import withApollo from '../../lib/withApollo';
import SubscriptionPayments, { SubscriptionPaymentsProps } from './SubscriptionPayments.module';

export const Default = withApollo((props: SubscriptionPaymentsProps) => <SubscriptionPayments {...props} />);

export default {
  title: 'modules/SubscriptionPayments',
  component: SubscriptionPayments,
  decorators: [
    (Story: React.ComponentType<{}>) => (
      <Box p={2}>
        <Story />
      </Box>
    ),
  ],
  args: { subscriptionId: 1 },
} as Meta;
