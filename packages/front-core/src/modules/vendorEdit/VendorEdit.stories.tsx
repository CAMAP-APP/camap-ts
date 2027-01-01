import { Meta } from '@storybook/react';
import React from 'react';
import withApollo from '../../lib/withApollo';
import VendorEdit, { VendorEditProps } from './VendorEdit.module';

export const Default = withApollo((props: VendorEditProps) => <VendorEdit {...props} />);

export default {
  title: 'modules/VendorEdit',
  component: VendorEdit,
  args: { vendorId: 1, canEditEmail: false },
} as Meta;
