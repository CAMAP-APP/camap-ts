import { Box } from '@mui/material';
import { Meta } from '@storybook/react';
import React from 'react';
import withApollo from '../../lib/withApollo';
import MyContracts, { MyContractsProps } from './MyContracts.module';

export const Default = withApollo((props: MyContractsProps) => <MyContracts {...props} />);

export default {
  title: 'modules/MyContracts',
  component: MyContracts,
  decorators: [
    (Story: React.ComponentType<{}>) => (
      <Box p={2}>
        <Story />
      </Box>
    ),
  ],
  args: { groupId: 1 },
} as Meta;
