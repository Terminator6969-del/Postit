// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import { FC } from 'react';
import {
  PostComment,
  withProvider,
} from '@postitza/frontend/components/new-launch/providers/high.order.provider';
import { MoltbookDto } from '@postitza/nestjs-libraries/dtos/posts/providers-settings/moltbook.dto';
import { useSettings } from '@postitza/frontend/components/launches/helpers/use.values';
import { Input } from '@postitza/react/form/input';
import { useT } from '@postitza/react/translation/get.transation.service.client';

const MoltbookSettings: FC = () => {
  const form = useSettings();
  const t = useT();

  return (
    <div>
      <Input
        label={t('submolt', 'Submolt')}
        placeholder="general"
        {...form.register('submolt')}
      />
    </div>
  );
};

export default withProvider({
  postComment: PostComment.COMMENT,
  minimumCharacters: [],
  SettingsComponent: MoltbookSettings,
  CustomPreviewComponent: undefined,
  dto: MoltbookDto,
  maximumCharacters: 300,
});
