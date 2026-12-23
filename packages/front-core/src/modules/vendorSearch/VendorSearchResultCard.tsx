import { SearchVendorsQuery } from '@gql';
import AddIcon from '@mui/icons-material/Add';
import { Avatar, Box, Button, Card, Link, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import { getNewCatalogUrl, getVendorUrl } from './vendorSearch.utils';

interface Props {
  vendor: SearchVendorsQuery['searchVendors'][number];
}

const DEFAULT_VENDOR_IMAGE = '/img/vendor.png';

const VendorSearchResultCard = ({ vendor }: Props) => {
  const { t, tVendorDash } = useCamapTranslation({
    t: 'vendor-search',
    tVendorDash: 'vendorDashboard',
  });
  const isDisabled = vendor.disabled != null;

  return (
    <Card variant="outlined" sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Box display="flex" gap={2} flexGrow={1}>
        <Avatar
          variant="rounded"
          src={vendor.image ?? DEFAULT_VENDOR_IMAGE}
          alt=""
          sx={{ width: 64, height: 64, opacity: isDisabled ? 0.5 : 1 }}
        />
        <Box minWidth={0}>
          <Link
            href={getVendorUrl(vendor.id)}
            aria-label={t('viewVendor', { name: vendor.name })}
            fontWeight="bold"
            sx={{ overflowWrap: 'anywhere' }}
          >
            {vendor.name}
          </Link>
          <Typography variant="body2" color="text.secondary">
            {vendor.zipCode} {vendor.city}
          </Typography>
          {isDisabled && (
            <Typography variant="body2" color="error">
              {t('disabled', { reason: tVendorDash(`disabledReason_${vendor.disabled}`) })}
            </Typography>
          )}
        </Box>
      </Box>
      {!isDisabled && (
        <Box>
          <Button size="small" variant="contained" startIcon={<AddIcon />} href={getNewCatalogUrl(vendor.id)}>
            {t('newCatalog')}
          </Button>
        </Box>
      )}
    </Card>
  );
};

export default VendorSearchResultCard;
