// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, { FC, Fragment, useCallback, useState } from 'react';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import useSWR from 'swr';
import { useUser } from '@postitza/frontend/components/layout/user.context';
import { Button } from '@postitza/react/form/button';
import { useModals } from '@postitza/frontend/components/layout/new-modal';
import { Input } from '@postitza/react/form/input';
import { FormProvider, useForm } from 'react-hook-form';
import { array, object, string } from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { Select } from '@postitza/react/form/select';
import { PickPlatforms } from '@postitza/frontend/components/launches/helpers/pick.platform.component';
import { useToaster } from '@postitza/react/toaster/toaster';
import clsx from 'clsx';
import { deleteDialog } from '@postitza/react/helpers/delete.dialog';
import { useT } from '@postitza/react/translation/get.transation.service.client';
import {
  useWebhookDeliveries,
  WebhookDelivery,
} from '@postitza/frontend/components/webhooks/use.webhook.deliveries';


const Deliveries: FC<{ id: string }> = ({ id }) => {
  const t = useT();
  const { data, isLoading } = useWebhookDeliveries(id);

  if (isLoading) {
    return <div className="text-customColor18">{t('loading', 'Loading...')}</div>;
  }

  if (!data?.length) {
    return (
      <div className="text-customColor18">
        {t(
          'no_deliveries_yet',
          'Nothing sent yet. Use “Send test” to check the endpoint.'
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[10px] max-h-[400px] overflow-auto">
      {data.map((delivery: WebhookDelivery) => (
        <div
          key={delivery.id}
          className="bg-sixth border-fifth border rounded-[4px] p-[12px] flex flex-col gap-[4px]"
        >
          <div className="flex items-center justify-between gap-[10px]">
            <div className="flex items-center gap-[8px]">
              <span
                className={clsx(
                  'w-[8px] h-[8px] rounded-full',
                  delivery.ok ? 'bg-[#2f9e44]' : 'bg-[#e03131]'
                )}
              />
              <span>{delivery.event}</span>
              <span className="text-customColor18">
                {delivery.statusCode ?? '—'}
              </span>
            </div>
            <span className="text-customColor18">
              {new Date(delivery.createdAt).toLocaleString()}
              {delivery.durationMs != null ? ` · ${delivery.durationMs}ms` : ''}
            </span>
          </div>
          {delivery.error && (
            <div className="text-[13px] text-customColor18 break-words">
              {delivery.error}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

export const Webhooks: FC = () => {
  const fetch = useFetch();
  const user = useUser();
  const modal = useModals();
  const toaster = useToaster();
  const t = useT();
  const list = useCallback(async () => {
    return (await fetch('/webhooks')).json();
  }, []);
  const { data, mutate } = useSWR('webhooks', list);
  const addWebhook = useCallback(
    (data?: any) => () => {
      modal.openModal({
        title: data ? t('update_webhook', 'Update webhook') : t('add_webhook', 'Add webhook'),
        withCloseButton: true,
        children: <AddOrEditWebhook data={data} reload={mutate} />,
      });
    },
    [t]
  );
  const deleteHook = useCallback(
    (data: any) => async () => {
      if (
        await deleteDialog(
          t(
            'are_you_sure_you_want_to_delete',
            `Are you sure you want to delete ${data.name}?`,
            { name: data.name }
          )
        )
      ) {
        await fetch(`/webhooks/${data.id}`, {
          method: 'DELETE',
        });
        mutate();
        toaster.show(t('webhook_deleted_successfully', 'Webhook deleted successfully'), 'success');
      }
    },
    []
  );
  const openDeliveries = useCallback(
    (webhook: any) => () => {
      modal.openModal({
        title: t('webhook_deliveries', 'Recent deliveries'),
        withCloseButton: true,
        children: <Deliveries id={webhook.id} />,
      });
    },
    [t]
  );

  return (
    <div className="flex flex-col">
      <h3 className="text-[20px]">
        {t('webhooks', 'Webhooks')} ({data?.length || 0}/{user?.tier?.webhooks})
      </h3>
      <div className="text-customColor18 mt-[4px]">
        {t(
          'webhooks_are_a_way_to_get_notified_when_something_happens_in_postitza_via_an_http_request',
          'Webhooks are a way to get notified when something happens in PostitZA via\n        an HTTP request.'
        )}
      </div>
      <div className="my-[16px] mt-[16px] bg-sixth border-fifth items-center border rounded-[4px] p-[24px] flex gap-[24px]">
        <div className="flex flex-col w-full">
          {!!data?.length && (
            <div className="grid grid-cols-[1fr,1fr,1fr,1fr] w-full gap-y-[10px]">
              <div>{t('name', 'Name')}</div>
              <div>{t('url', 'URL')}</div>
              <div>{t('edit', 'Edit')}</div>
              <div>{t('delete', 'Delete')}</div>
              {data?.map((p: any) => (
                <Fragment key={p.id}>
                  <div className="flex flex-col justify-center">{p.name}</div>
                  <div className="flex flex-col justify-center">{p.url}</div>
                  <div className="flex flex-col justify-center">
                    <div>
                      <Button onClick={addWebhook(p)}>
                        {t('edit', 'Edit')}
                      </Button>
                    </div>
                  </div>
                  <div className="flex flex-col justify-center">
                    <div className="flex gap-[8px]">
                      <Button onClick={openDeliveries(p)}>
                        {t('deliveries', 'Deliveries')}
                      </Button>
                      <Button onClick={deleteHook(p)}>
                        {t('delete', 'Delete')}
                      </Button>
                    </div>
                  </div>
                </Fragment>
              ))}
            </div>
          )}
          <div>
            <Button
              onClick={addWebhook()}
              className={clsx((data?.length || 0) > 0 && 'my-[16px]')}
            >
              {t('add_a_webhook', 'Add a webhook')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
const details = object().shape({
  name: string().required(),
  url: string().url().required(),
  integrations: array(),
});
const getWebhookOptions = (t: (key: string, fallback: string) => string) => [
  {
    label: t('all_integrations', 'All integrations'),
    value: 'all',
  },
  {
    label: t('specific_integrations', 'Specific integrations'),
    value: 'specific',
  },
];
export const AddOrEditWebhook: FC<{
  data?: any;
  reload: () => void;
}> = (props) => {
  const { data, reload } = props;
  const fetch = useFetch();
  const t = useT();
  const options = getWebhookOptions(t);
  const [allIntegrations, setAllIntegrations] = useState(
    (data?.integrations?.length || 0) > 0 ? options[1] : options[0]
  );
  const modal = useModals();
  const toast = useToaster();
  const form = useForm({
    resolver: yupResolver(details),
    values: {
      name: data?.name || '',
      url: data?.url || '',
      integrations: data?.integrations?.map((p: any) => p.integration) || [],
    },
  });
  const integrations = form.watch('integrations');
  const integration = useCallback(async () => {
    return (await fetch('/integrations/list')).json();
  }, []);
  const changeIntegration = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const findValue = options.find(
        (option) => option.value === e.target.value
      )!;
      setAllIntegrations(findValue);
      if (findValue.value === 'all') {
        form.setValue('integrations', []);
      }
    },
    []
  );
  const { data: dataList, isLoading } = useSWR('integrations', integration, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    revalidateIfStale: false,
    revalidateOnMount: true,
    refreshWhenHidden: false,
    refreshWhenOffline: false,
  });
  const callBack = useCallback(
    async (values: any) => {
      await fetch('/webhooks', {
        method: data?.id ? 'PUT' : 'POST',
        body: JSON.stringify({
          ...(data?.id
            ? {
                id: data.id,
              }
            : {}),
          ...values,
        }),
      });
      toast.show(
        data?.id
          ? t('webhook_updated_successfully', 'Webhook updated successfully')
          : t('webhook_added_successfully', 'Webhook added successfully'),
        'success'
      );
      modal.closeAll();
      reload();
    },
    [data, integrations]
  );
  const sendTest = useCallback(async () => {
    // The API sends a signed sample and records it, so what customers verify is
    // exactly what a real delivery looks like.
    if (!data?.id) {
      toast.show(
        t('webhook_test_after_save', 'Save the webhook before sending a test'),
        'warning'
      );
      return;
    }
    toast.show(t('webhook_sent', 'Webhook send'), 'success');
    try {
      await fetch(`/webhooks/${data.id}/test`, {
        method: 'POST',
      });
    } catch (e) {}
  }, [data?.id, t, toast]);

  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(callBack)}>
        <div className="relative flex gap-[20px] flex-col flex-1 rounded-[4px] pt-0">
          <div>
            <Input
              label="Name"
              translationKey="label_name"
              {...form.register('name')}
            />
            <Input
              label="URL"
              translationKey="label_url"
              {...form.register('url')}
            />
            <Select
              value={allIntegrations.value}
              name="integrations"
              label="Integrations"
              translationKey="label_integrations"
              disableForm={true}
              onChange={changeIntegration}
            >
              {options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
            {allIntegrations.value === 'specific' && dataList && !isLoading && (
              <PickPlatforms
                integrations={dataList.integrations}
                selectedIntegrations={integrations as any[]}
                onChange={(e) => form.setValue('integrations', e)}
                singleSelect={false}
                toolTip={true}
                isMain={true}
              />
            )}
            <div className="flex gap-[10px]">
              <Button
                type="submit"
                className="mt-[24px]"
                disabled={
                  !form.formState.isValid ||
                  (allIntegrations.value === 'specific' &&
                    !integrations?.length)
                }
              >
                {t('save', 'Save')}
              </Button>
              <Button
                type="button"
                secondary={true}
                className="mt-[24px]"
                onClick={sendTest}
                disabled={
                  !form.formState.isValid ||
                  (allIntegrations.value === 'specific' &&
                    !integrations?.length)
                }
              >
                {t('send_test', 'Send Test')}
              </Button>
            </div>
          </div>
        </div>
      </form>
    </FormProvider>
  );
};
