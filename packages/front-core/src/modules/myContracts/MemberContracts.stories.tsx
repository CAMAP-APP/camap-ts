import { Box } from '@mui/material';
import { Meta } from '@storybook/react';
import React from 'react';
import withApollo from '../../lib/withApollo';
import MemberContracts, { MemberContractsProps } from './MemberContracts.module';

export const Default = withApollo((props: MemberContractsProps) => <MemberContracts {...props} />);

export default {
  title: 'modules/MemberContracts',
  component: MemberContracts,
  decorators: [
    (Story: React.ComponentType<{}>) => (
      <Box p={2}>
        <Story />
      </Box>
    ),
  ],
  args: { groupId: 1, userId: 1 },
} as Meta;
