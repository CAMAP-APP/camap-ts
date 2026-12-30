import { Meta } from '@storybook/react';
import React from 'react';
import withApollo from '../../lib/withApollo';
import GroupCreate from './GroupCreate.module';

export const Default = withApollo(() => <GroupCreate />);

export default {
  title: 'modules/GroupCreate',
  component: GroupCreate,
} as Meta;
