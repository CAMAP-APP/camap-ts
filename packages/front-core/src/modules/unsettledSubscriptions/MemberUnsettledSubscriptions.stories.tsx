import { Box } from '@mui/material';
import { Meta } from '@storybook/react';
import React from 'react';
import withApollo from '../../lib/withApollo';
import MemberUnsettledSubscriptions, { MemberUnsettledSubscriptionsProps } from './MemberUnsettledSubscriptions.module';

export const Default = withApollo((props: MemberUnsettledSubscriptionsProps) => <MemberUnsettledSubscriptions {...props} />);

export default {
  title: 'modules/MemberUnsettledSubscriptions',
  component: MemberUnsettledSubscriptions,
  decorators: [
    (Story: React.ComponentType<{}>) => (
      <Box p={2}>
        <Story />
      </Box>
    ),
  ],
  args: { groupId: 1, userId: 1 },
} as Meta;
