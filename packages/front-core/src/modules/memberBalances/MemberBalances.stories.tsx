import { Box } from '@mui/material';
import { Meta } from '@storybook/react';
import React from 'react';
import withApollo from '../../lib/withApollo';
import MemberBalances, { MemberBalancesProps } from './MemberBalances.module';

export const Default = withApollo((props: MemberBalancesProps) => <MemberBalances {...props} />);

export default {
  title: 'modules/MemberBalances',
  component: MemberBalances,
  decorators: [
    (Story: React.ComponentType<{}>) => (
      <Box p={2}>
        <Story />
      </Box>
    ),
  ],
  args: {
    groupId: 1,
  },
} as Meta;
