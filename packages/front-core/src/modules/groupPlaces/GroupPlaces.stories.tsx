import { Box } from '@mui/material';
import { Meta } from '@storybook/react';
import React from 'react';
import withApollo from '../../lib/withApollo';
import GroupPlaces, { GroupPlacesProps } from './GroupPlaces.module';

export const Default = withApollo((props: GroupPlacesProps) => <GroupPlaces {...props} />);

export default {
  title: 'modules/GroupPlaces',
  component: GroupPlaces,
  decorators: [
    (Story: React.ComponentType<{}>) => (
      <Box p={2}>
        <Story />
      </Box>
    ),
  ],
  args: { groupId: 1 },
} as Meta;
