// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { Global, Module } from '@nestjs/common';
import { ImagesSlides } from '@postitza/nestjs-libraries/videos/images-slides/images.slides';
import { VideoManager } from '@postitza/nestjs-libraries/videos/video.manager';
import { Seedance } from '@postitza/nestjs-libraries/videos/seedance/seedance';

@Global()
@Module({
  providers: [ImagesSlides, Seedance, VideoManager],
  get exports() {
    return this.providers;
  },
})
export class VideoModule {}
