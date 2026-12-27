// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Injectable } from '@nestjs/common';
import { Activity, ActivityMethod } from 'nestjs-temporal-core';
import { VideoEffectsService } from '@postitza/nestjs-libraries/database/prisma/video-effects/video.effects.service';

@Injectable()
@Activity()
export class VideoEffectActivity {
  constructor(private _videoEffectsService: VideoEffectsService) {}

  @ActivityMethod()
  async renderVideoEffect({ effectId }: { effectId: string }) {
    return this._videoEffectsService.renderEffect(effectId);
  }

  @ActivityMethod()
  async failVideoEffect({ effectId }: { effectId: string }) {
    return this._videoEffectsService.failEffect(effectId);
  }
}
