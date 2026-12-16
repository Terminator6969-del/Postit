// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import { FormProvider, SubmitHandler, useForm } from 'react-hook-form';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import Link from 'next/link';
import { Button } from '@postitza/react/form/button';
import { Input } from '@postitza/react/form/input';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { classValidatorResolver } from '@hookform/resolvers/class-validator';
import { CreateOrgUserDto } from '@postitza/nestjs-libraries/dtos/auth/create.org.user.dto';
import { GithubProvider } from '@postitza/frontend/components/auth/providers/github.provider';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  destinationAfterAuth,
  rememberPlan,
} from '@postitza/frontend/components/auth/plan.intent';
import { LoadingComponent } from '@postitza/frontend/components/layout/loading';
import clsx from 'clsx';
import { GoogleProvider } from '@postitza/frontend/components/auth/providers/google.provider';
import { AppleProvider } from '@postitza/frontend/components/auth/providers/apple.provider';
import { OauthProvider } from '@postitza/frontend/components/auth/providers/oauth.provider';
import { useFireEvents } from '@postitza/helpers/utils/use.fire.events';
import { useVariables } from '@postitza/react/helpers/variable.context';
import { useTrack } from '@postitza/react/helpers/use.track';
import { TrackEnum } from '@postitza/nestjs-libraries/user/track.enum';
import { FarcasterProvider } from '@postitza/frontend/components/auth/providers/farcaster.provider';
import dynamic from 'next/dynamic';
import { WalletUiProvider } from '@postitza/frontend/components/auth/providers/placeholder/wallet.ui.provider';
import { useT } from '@postitza/react/translation/get.transation.service.client';
import useCookie from 'react-use-cookie';
import { useAttribution } from '@postitza/frontend/components/auth/attribution.component';
const WalletProvider = dynamic(
  () => import('@postitza/frontend/components/auth/providers/wallet.provider'),
  {
    ssr: false,
    loading: () => <WalletUiProvider />,
  }
);
type Inputs = {
  email: string;
  password: string;
  company: string;
  providerToken: string;
  provider: string;
};
export function Register() {
  const getQuery = useSearchParams();
  const fetch = useFetch();
  const [provider] = useState(getQuery?.get('provider')?.toUpperCase());
  const [code, setCode] = useState(getQuery?.get('code') || '');
  const [state] = useState(getQuery?.get('state') || '');
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (provider && code) {
      load();
    }
  }, []);
  const load = useCallback(async () => {
    const { token } = await (
      await fetch(`/auth/oauth/${provider?.toUpperCase() || 'LOCAL'}/exists`, {
        method: 'POST',
        body: JSON.stringify({
          code,
          state,
        }),
      })
    ).json();
    if (token) {
      setCode(token);
      setShow(true);
    }
  }, [provider, code]);
  if (!code && !provider) {
    return <RegisterAfter token="" provider="LOCAL" />;
  }
  if (!show) {
    return <LoadingComponent />;
  }
  return (
    <RegisterAfter token={code} provider={provider?.toUpperCase() || 'LOCAL'} />
  );
}
function getHelpfulReasonForRegistrationFailure(httpCode: number) {
  switch (httpCode) {
    case 400:
      return 'Email already exists';
    case 404:
      return 'Your browser got a 404 when trying to contact the API, the most likely reasons for this are the NEXT_PUBLIC_BACKEND_URL is set incorrectly, or the backend is not running.';
  }
  return 'Unhandled error: ' + httpCode;
}
export function RegisterAfter({
  token,
  provider,
}: {
  token: string;
  provider: string;
}) {
  const t = useT();
  const {
    isGeneral,
    genericOauth,
    googleAuthEnabled,
    neynarClientId,
    appleClientId,
    billingEnabled,
    backendUrl,
  } = useVariables();
  // Social buttons only appear when at least one can complete a signup.
  const hasSocialLogin =
    !isGeneral ||
    genericOauth ||
    googleAuthEnabled ||
    !!appleClientId ||
    !!neynarClientId ||
    billingEnabled;
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const fireEvents = useFireEvents();
  const track = useTrack();
  const [datafast_visitor_id] = useCookie('datafast_visitor_id');
  const getAttribution = useAttribution();
  const isAfterProvider = useMemo(() => {
    return !!token && !!provider;
  }, [token, provider]);
  const resolver = useMemo(() => {
    return classValidatorResolver(CreateOrgUserDto);
  }, []);
  const form = useForm<Inputs>({
    resolver,
    defaultValues: {
      providerToken: token,
      provider: provider,
    },
  });
  const fetchData = useFetch();
  const devBypass = process.env.NEXT_PUBLIC_DEV_AUTH_BYPASS === 'true';
  const [devLoading, setDevLoading] = useState(false);
  const [devError, setDevError] = useState('');

  // Self-contained: this component does not have the outer query hook, and the
  // plan only has to survive until the redirect below.
  const rememberChosenPlan = () => {
    if (typeof window === 'undefined') return;
    rememberPlan(new URLSearchParams(window.location.search).get('plan'));
  };

  // Same local-dev shortcut as the sign-in screen: direct fetch, cookies from
  // the exposed headers, one navigation. Avoids the shared fetch helper's
  // reload/onboarding race.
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
      if (auth) document.cookie = `auth=${auth}; path=/; max-age=${oneYear}`;
      if (showorg) document.cookie = `showorg=${showorg}; path=/; max-age=${oneYear}`;
      rememberChosenPlan();
      window.location.href = destinationAfterAuth();
    } catch (e: any) {
      setDevError(e?.message || 'Could not open the demo dashboard');
      setDevLoading(false);
    }
  };

  const onSubmit: SubmitHandler<Inputs> = async (data) => {
    setLoading(true);
    await fetchData('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        ...data,
        datafast_visitor_id,
        attribution: getAttribution(),
      }),
    })
      .then(async (response) => {
        setLoading(false);
        if (response.status === 200) {
          fireEvents('register');
          rememberChosenPlan();
          return track(TrackEnum.CompleteRegistration).then(() => {
            if (response.headers.get('activate') === 'true') {
              router.push('/auth/activate');
            } else {
              router.push('/auth/login');
            }
          });
        } else {
          form.setError('email', {
            message: await response.text(),
          });
        }
      })
      .catch((e) => {
        form.setError('email', {
          message:
            'General error: ' +
            e.toString() +
            '. Please check your browser console.',
        });
      });
  };
  return (
    <FormProvider {...form}>
      <form className="flex-1 flex" onSubmit={form.handleSubmit(onSubmit)}>
        <div className="flex flex-col flex-1">
          <div>
            <h1 className="text-[40px] font-[500] -tracking-[0.8px] text-start cursor-pointer">
              {t('sign_up', 'Sign Up')}
            </h1>
          </div>
          {hasSocialLogin && (
            <div className="text-[14px] mt-[32px] mb-[12px]">
              {t('continue_with', 'Continue With')}
            </div>
          )}
          <div className="flex flex-col text-[14px]">
            {hasSocialLogin &&
              !isAfterProvider &&
              (!isGeneral ? (
                <GithubProvider />
              ) : (
                <div className="gap-[8px] flex">
                  {genericOauth && isGeneral ? (
                    <OauthProvider />
                  ) : (
                    googleAuthEnabled && <GoogleProvider />
                  )}
                  {!!appleClientId && <AppleProvider />}
                  {!!neynarClientId && <FarcasterProvider />}
                  {billingEnabled && <WalletProvider />}
                </div>
              ))}
            {hasSocialLogin && !isAfterProvider && (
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
                {!isAfterProvider && (
                  <>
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
                  </>
                )}
                <Input
                  label="Company (optional)"
                  translationKey="label_company_optional"
                  {...form.register('company')}
                  autoComplete="off"
                  type="text"
                  placeholder={t('label_company_optional', 'Company (optional)')}
                />
              </div>
              <div className={clsx('text-[12px]')}>
                {t(
                  'by_registering_you_agree_to_our',
                  'By registering you agree to our'
                )}
                &nbsp;
                <a
                  href="/auth/terms"
                  className="underline hover:font-bold"
                  rel="nofollow"
                >
                  {t('terms_of_service', 'Terms of Service')}
                </a>
                &nbsp;
                {t('and', 'and')}&nbsp;
                <a
                  href="/auth/privacy"
                  rel="nofollow"
                  className="underline hover:font-bold"
                >
                  {t('privacy_policy', 'Privacy Policy')}
                </a>
                &nbsp;
              </div>
              <div className="text-center mt-6">
                <div className="w-full flex">
                  <Button
                    type="submit"
                    className="flex-1 rounded-[10px] !h-[52px]"
                    loading={loading}
                  >
                    {t('create_account', 'Create Account')}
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
                      Skip sign up — open demo dashboard
                    </Button>
                    {devError && (
                      <p className="text-red-400 text-xs break-words">{devError}</p>
                    )}
                  </div>
                )}
                <p className="mt-4 text-sm">
                  {t('already_have_an_account', 'Already Have An Account?')}
                  &nbsp;
                  <Link
                    href="/auth/login"
                    className="underline  cursor-pointer"
                  >
                    {t('sign_in', 'Sign In')}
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
