import { Box } from '@mui/material';
import { Meta } from '@storybook/react';
import React from 'react';
import withApollo from '../../lib/withApollo';
import SubscriptionContractButton, { SubscriptionContractButtonProps } from './SubscriptionContractButton.module';

export const Default = withApollo((props: SubscriptionContractButtonProps) => <SubscriptionContractButton {...props} />);

export default {
  title: 'modules/SubscriptionContractButton',
  component: SubscriptionContractButton,
  decorators: [
    (Story: React.ComponentType<{}>) => (
      <Box p={2}>
        <Story />
      </Box>
    ),
  ],
  args: {
    subscriptionId: 1,
  },
} as Meta;
