// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import { FC } from 'react';
import {
  PostComment,
  withProvider,
} from '@postitza/frontend/components/new-launch/providers/high.order.provider';
import { DevToSettingsDto } from '@postitza/nestjs-libraries/dtos/posts/providers-settings/dev.to.settings.dto';
import { Input } from '@postitza/react/form/input';
import { MediaComponent } from '@postitza/frontend/components/media/media.component';
import { SelectOrganization } from '@postitza/frontend/components/new-launch/providers/devto/select.organization';
import { DevtoTags } from '@postitza/frontend/components/new-launch/providers/devto/devto.tags';
import { useMediaDirectory } from '@postitza/react/helpers/use.media.directory';
import clsx from 'clsx';
import { Canonical } from '@postitza/react/form/canonical';
import { useIntegration } from '@postitza/frontend/components/launches/helpers/use.integration';
import { useSettings } from '@postitza/frontend/components/launches/helpers/use.values';

const DevtoSettings: FC = () => {
  const form = useSettings();
  const { date } = useIntegration();
  return (
    <>
      <Input label="Title" {...form.register('title')} />
      <Canonical
        date={date}
        label="Canonical Link"
        {...form.register('canonical')}
      />
      <MediaComponent
        label="Cover picture"
        description="Add a cover picture"
        {...form.register('main_image')}
      />
      <div className="mt-[20px]">
        <SelectOrganization {...form.register('organization')} />
      </div>
      <div>
        <DevtoTags
          label="Tags (Maximum 4)"
          {...form.register('tags', {
            value: [],
          })}
        />
      </div>
    </>
  );
};
export default withProvider({
  postComment: PostComment.COMMENT,
  minimumCharacters: [],
  SettingsComponent: DevtoSettings,
  CustomPreviewComponent: undefined, // DevtoPreview,
  dto: DevToSettingsDto,
  maximumCharacters: 100000,
});
