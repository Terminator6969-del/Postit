// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import { FC } from 'react';
import {
  PostComment,
  withProvider,
} from '@postitza/frontend/components/new-launch/providers/high.order.provider';
import { useSettings } from '@postitza/frontend/components/launches/helpers/use.values';
import { Input } from '@postitza/react/form/input';
import { HashnodePublications } from '@postitza/frontend/components/new-launch/providers/hashnode/hashnode.publications';
import { HashnodeTags } from '@postitza/frontend/components/new-launch/providers/hashnode/hashnode.tags';
import { HashnodeSettingsDto } from '@postitza/nestjs-libraries/dtos/posts/providers-settings/hashnode.settings.dto';
import { useIntegration } from '@postitza/frontend/components/launches/helpers/use.integration';
import { useMediaDirectory } from '@postitza/react/helpers/use.media.directory';
import clsx from 'clsx';
import { MediaComponent } from '@postitza/frontend/components/media/media.component';
import { Canonical } from '@postitza/react/form/canonical';

const HashnodeSettings: FC = () => {
  const form = useSettings();
  const { date } = useIntegration();
  return (
    <>
      <Input label="Title" {...form.register('title')} />
      <Input label="Subtitle" {...form.register('subtitle')} />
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
        <HashnodePublications {...form.register('publication')} />
      </div>
      <div>
        <HashnodeTags label="Tags" {...form.register('tags')} />
      </div>
    </>
  );
};
export default withProvider({
  postComment: PostComment.COMMENT,
  minimumCharacters: [],
  SettingsComponent: HashnodeSettings,
  CustomPreviewComponent: undefined, // HashnodePreview,
  dto: HashnodeSettingsDto,
  maximumCharacters: 10000,
});
