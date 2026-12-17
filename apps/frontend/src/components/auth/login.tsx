// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import { useForm, FormProvider } from 'react-hook-form';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import Link from 'next/link';
import { Button } from '@postitza/react/form/button';
import { Input } from '@postitza/react/form/input';
import { useMemo, useState } from 'react';
import { classValidatorResolver } from '@hookform/resolvers/class-validator';
import { LoginUserDto } from '@postitza/nestjs-libraries/dtos/auth/login.user.dto';
import { GithubProvider } from '@postitza/frontend/components/auth/providers/github.provider';
import { OauthProvider } from '@postitza/frontend/components/auth/providers/oauth.provider';
import { GoogleProvider } from '@postitza/frontend/components/auth/providers/google.provider';
import { AppleProvider } from '@postitza/frontend/components/auth/providers/apple.provider';
import { useVariables } from '@postitza/react/helpers/variable.context';
import { FarcasterProvider } from '@postitza/frontend/components/auth/providers/farcaster.provider';
import { useT } from '@postitza/react/translation/get.transation.service.client';
import { useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import {
  destinationAfterAuth,
  rememberPlan,
} from '@postitza/frontend/components/auth/plan.intent';
type Inputs = {
  email: string;
  password: string;
  providerToken: '';
  provider: 'LOCAL';
};
export function Login() {
  const t = useT();
  const [loading, setLoading] = useState(false);
  const [notActivated, setNotActivated] = useState(false);
  const {
    isGeneral,
    neynarClientId,
    appleClientId,
    genericOauth,
    googleAuthEnabled,
    backendUrl,
  } = useVariables();

  // The email form is always available; social buttons only appear when at
  // least one of them can actually complete a login.
  const hasSocialLogin =
    !isGeneral ||
    genericOauth ||
    googleAuthEnabled ||
    !!appleClientId ||
    !!neynarClientId;
  const resolver = useMemo(() => {
    return classValidatorResolver(LoginUserDto);
  }, []);
  const form = useForm<Inputs>({
    resolver,
    defaultValues: {
      providerToken: '',
      provider: 'LOCAL',
    },
  });
  const fetchData = useFetch();
  const devBypass = process.env.NEXT_PUBLIC_DEV_AUTH_BYPASS === 'true';
  const [devLoading, setDevLoading] = useState(false);
  const [devError, setDevError] = useState('');
  const searchParams = useSearchParams();

  // Landing here from /pricing?plan=… keeps the choice for after sign-in.
  useEffect(() => {
    rememberPlan(searchParams.get('plan'));
  }, [searchParams]);

  // Self-contained on purpose: the shared fetch helper reacts to the backend's
  // `reload` header by calling window.location.reload() itself, which raced
  // with our own navigation and left the button stuck on its spinner. Here we
  // call the endpoint directly, copy the auth/showorg headers into cookies the
  // Next.js proxy understands, then navigate exactly once.
  const enterDemo = async () => {
    setDevLoading(true);
    setDevError('');
    try {
      const res = await fetch(`${backendUrl}/auth/dev-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) {
        throw new Error((await res.text()) || `HTTP ${res.status}`);
      }
      const auth = res.headers.get('auth');
      const showorg = res.headers.get('showorg');
      const oneYear = 365 * 24 * 60 * 60;
      if (auth) {
        document.cookie = `auth=${auth}; path=/; max-age=${oneYear}`;
      }
      if (showorg) {
        document.cookie = `showorg=${showorg}; path=/; max-age=${oneYear}`;
      }
      window.location.href = destinationAfterAuth();
    } catch (e: any) {
      // A stopped API shows up as a network TypeError. Name the service that
      // is down instead of leaving the browser's "Failed to fetch" on screen.
      setDevError(
        e instanceof TypeError
          ? `Can't reach the API at ${backendUrl}. Start the backend and try again.`
          : e?.message || 'Could not open the demo dashboard'
      );
      setDevLoading(false);
    }
  };

  // "Admin Sign in" sends the ordinary credential check, then returns to the
  // admin Users tab once the backend's reload header is handled. The entry
  // point travels with the submit (not a ref) so a failed validation cannot
  // leave a later ordinary sign-in pointing at the admin page.
  const onSubmit = async (data: Inputs, adminEntry: boolean) => {
    let previousReturnUrl: string | null = null;
    if (adminEntry) {
      try {
        previousReturnUrl = window.localStorage.getItem('returnUrl');
        window.localStorage.setItem(
          'returnUrl',
          `${window.location.origin}/admin/users`
        );
      } catch (e) {
        /** storage disabled **/
      }
    }
    setLoading(true);
    setNotActivated(false);
    const login = await fetchData('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        ...data,
        provider: 'LOCAL',
      }),
    });
    if (login.status === 400) {
      const errorMessage = await login.text();
      if (errorMessage === 'User is not activated') {
        setNotActivated(true);
      } else {
        form.setError('email', {
          message: errorMessage,
        });
      }
      if (adminEntry) {
        // A failed admin attempt must not redirect the next, ordinary sign-in
        // to the admin page: put the previous return URL back.
        try {
          if (previousReturnUrl === null) {
            window.localStorage.removeItem('returnUrl');
          } else {
            window.localStorage.setItem('returnUrl', previousReturnUrl);
          }
        } catch (e) {
          /** storage disabled **/
        }
      }
      setLoading(false);
    }
  };
  return (
    <FormProvider {...form}>
      <form
        className="flex-1 flex"
        onSubmit={form.handleSubmit((data) => onSubmit(data, false))}
      >
        <div className="flex flex-col flex-1">
          <div>
            <h1 className="text-[40px] font-[500] -tracking-[0.8px] text-start cursor-pointer">
              {t('sign_in', 'Sign In')}
            </h1>
          </div>
          {hasSocialLogin && (
            <div className="text-[14px] mt-[32px] mb-[12px]">
              {t('continue_with', 'Continue With')}
            </div>
          )}
          <div className="flex flex-col">
            {isGeneral && genericOauth ? (
              <OauthProvider />
            ) : !isGeneral ? (
              <GithubProvider />
            ) : hasSocialLogin ? (
              <div className="gap-[8px] flex">
                {googleAuthEnabled && <GoogleProvider />}
                {!!appleClientId && <AppleProvider />}
                {!!neynarClientId && <FarcasterProvider />}
              </div>
            ) : null}
            {hasSocialLogin && (
              <div className="h-[20px] mb-[24px] mt-[24px] relative">
                <div className="absolute w-full h-[1px] bg-fifth top-[50%] -translate-y-[50%]" />
                <div
                  className={`absolute z-[1] justify-center items-center w-full start-0 -top-[4px] flex`}
                >
                  <div className="px-[16px]">{t('or', 'or')}</div>
                </div>
              </div>
            )}
            <div className="flex flex-col gap-[12px]">
              <div className="text-textColor">
                <Input
                  label="Email"
                  translationKey="label_email"
                  {...form.register('email')}
                  type="email"
                  placeholder={t('email_address', 'Email Address')}
                />
                <Input
                  label="Password"
                  translationKey="label_password"
                  {...form.register('password')}
                  autoComplete="off"
                  type="password"
                  placeholder={t('label_password', 'Password')}
                />
              </div>
              {notActivated && (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-[10px] p-4 mb-4">
                  <p className="text-amber-400 text-sm mb-2">
                    {t(
                      'account_not_activated',
                      'Your account is not activated yet. Please check your email for the activation link.'
                    )}
                  </p>
                  <Link
                    href="/auth/activate"
                    className="text-amber-400 underline hover:font-bold text-sm"
                  >
                    {t('resend_activation_email', 'Resend Activation Email')}
                  </Link>
                </div>
              )}
              <div className="text-center mt-6">
                <div className="w-full flex">
                  <Button
                    type="submit"
                    className="flex-1 rounded-[10px] !h-[52px]"
                    loading={loading}
                  >
                    {t('sign_in_1', 'Sign in')}
                  </Button>
                </div>
                <div className="w-full flex mt-[12px]">
                  <Button
                    type="button"
                    className="flex-1 rounded-[10px] !h-[52px] border border-newColColor"
                    loading={loading}
                    onClick={() => {
                      void form.handleSubmit((data) => onSubmit(data, true))();
                    }}
                  >
                    {t('admin_sign_in', 'Admin Sign in')}
                  </Button>
                </div>
                {devBypass && (
                  <div className="w-full flex flex-col gap-[8px] mt-[12px]">
                    <Button
                      type="button"
                      className="flex-1 rounded-[10px] !h-[52px] border border-newColColor"
                      loading={devLoading}
                      onClick={enterDemo}
                    >
                      Skip sign in â€” open demo dashboard
                    </Button>
                    {devError && (
                      <p className="text-red-400 text-xs break-words">
                        {devError}
                      </p>
                    )}
                  </div>
                )}
                <p className="mt-4 text-sm">
                  {t('don_t_have_an_account', "Don't Have An Account?")}&nbsp;
                  <Link href="/auth" className="underline cursor-pointer">
                    {t('sign_up', 'Sign Up')}
                  </Link>
                </p>
                <p className="mt-4 text-sm">
                  <Link
                    href="/auth/forgot"
                    className="underline hover:font-bold cursor-pointer"
                  >
                    {t('forgot_password', 'Forgot password')}
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </form>
    </FormProvider>
  );
}
