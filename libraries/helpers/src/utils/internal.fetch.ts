// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { cookies } from 'next/headers';
import { customFetch } from '@postitza/helpers/utils/custom.fetch.func';

export const internalFetch = async (url: string, options: RequestInit = {}) => {
  const cookieStore = await cookies();
  return customFetch(
    { baseUrl: process.env.BACKEND_INTERNAL_URL! },
    cookieStore?.get('auth')?.value!,
    cookieStore?.get('showorg')?.value!
  )(url, options);
};
