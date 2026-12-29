import { Module } from '@nestjs/common';
import { GeocodingService } from './geocoding.service';
import { IgnProvider } from './ign.provider';
import { PhotonProvider } from './photon.provider';

@Module({
  providers: [GeocodingService, IgnProvider, PhotonProvider],
  exports: [GeocodingService],
})
export class GeocodingModule {}
