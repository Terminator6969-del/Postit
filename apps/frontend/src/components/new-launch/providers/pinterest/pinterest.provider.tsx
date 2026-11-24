// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import { FC } from 'react';
import {
  PostComment,
  withProvider,
} from '@postitza/frontend/components/new-launch/providers/high.order.provider';
import { useSettings } from '@postitza/frontend/components/launches/helpers/use.values';
import { PinterestBoard } from '@postitza/frontend/components/new-launch/providers/pinterest/pinterest.board';
import { PinterestSettingsDto } from '@postitza/nestjs-libraries/dtos/posts/providers-settings/pinterest.dto';
import { Input } from '@postitza/react/form/input';
import { ColorPicker } from '@postitza/react/form/color.picker';
import { PinterestPreview } from '@postitza/frontend/components/new-launch/providers/pinterest/pinterest.preview';
const PinterestSettings: FC = () => {
  const { register, control } = useSettings();
  return (
    <div className="flex flex-col">
      <Input label={'Title'} {...register('title')} />
      <Input label={'Link'} {...register('link')} />
      <PinterestBoard {...register('board')} />
      <ColorPicker
        label="Select Pin Color"
        name="dominant_color"
        enabled={false}
        canBeCancelled={true}
      />
    </div>
  );
};
export default withProvider({
  postComment: PostComment.COMMENT,
  minimumCharacters: [],
  comments: false,
  SettingsComponent: PinterestSettings,
  CustomPreviewComponent: PinterestPreview,
  dto: PinterestSettingsDto,
  maximumCharacters: 500,
});
