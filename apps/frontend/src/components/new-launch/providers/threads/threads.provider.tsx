// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import {
  PostComment,
  withProvider,
} from '@postitza/frontend/components/new-launch/providers/high.order.provider';
import { ThreadFinisher } from '@postitza/frontend/components/new-launch/finisher/thread.finisher';
import { useT } from '@postitza/react/translation/get.transation.service.client';
import { useSettings } from '@postitza/frontend/components/launches/helpers/use.values';
import { ThreadsDto } from '@postitza/nestjs-libraries/dtos/posts/providers-settings/threads.dto';
import { Checkbox } from '@postitza/react/form/checkbox';
const SettingsComponent = () => {
  const t = useT();
  const { register } = useSettings();

  return (
    <>
      <div className="mb-5">
        <Checkbox
          label={t('label_made_with_ai', 'Made with AI')}
          {...register('made_with_ai')}
        />
      </div>

      <ThreadFinisher />
    </>
  );
};

export default withProvider({
  postComment: PostComment.POST,
  minimumCharacters: [],
  SettingsComponent: SettingsComponent,
  CustomPreviewComponent: undefined,
  dto: ThreadsDto,
  maximumCharacters: 500,
});
