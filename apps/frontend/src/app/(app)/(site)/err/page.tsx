// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { Metadata } from 'next';
import { getT } from '@postitza/react/translation/get.translation.service.backend';
export const metadata: Metadata = {
  title: 'Error',
  description: '',
};
export default async function Page() {
  const t = await getT();
  return (
    <div>
      {t(
        'we_are_experiencing_some_difficulty_try_to_refresh_the_page',
        'We are experiencing some difficulty, try to refresh the page'
      )}
    </div>
  );
}
