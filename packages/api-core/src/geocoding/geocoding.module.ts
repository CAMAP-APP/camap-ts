import { Module } from '@nestjs/common';
import { AddressSearchResolver } from './address-search.resolver';
import { AddressSearchService } from './address-search.service';
import { GeocodingService } from './geocoding.service';
import { IgnProvider } from './ign.provider';
import { PhotonProvider } from './photon.provider';

@Module({
  providers: [
    GeocodingService,
    IgnProvider,
    PhotonProvider,
    AddressSearchService,
    AddressSearchResolver,
  ],
  exports: [GeocodingService],
})
export class GeocodingModule {}
