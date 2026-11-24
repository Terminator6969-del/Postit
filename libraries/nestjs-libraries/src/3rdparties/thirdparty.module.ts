// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { Global, Module } from '@nestjs/common';
import { HeygenProvider } from '@postitza/nestjs-libraries/3rdparties/heygen/heygen.provider';
import { ReelFarmProvider } from '@postitza/nestjs-libraries/3rdparties/reelfarm/reelfarm.provider';
import { HubspotProvider } from '@postitza/nestjs-libraries/3rdparties/hubspot/hubspot.provider';
import { ThirdPartyManager } from '@postitza/nestjs-libraries/3rdparties/thirdparty.manager';

@Global()
@Module({
  providers: [
    HeygenProvider,
    ReelFarmProvider,
    HubspotProvider,
    ThirdPartyManager,
  ],
  get exports() {
    return this.providers;
  },
})
export class ThirdPartyModule {}
