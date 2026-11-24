// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
export const dynamic = 'force-dynamic';
import { BillingComponent } from '@postitza/frontend/components/billing/billing.component';
import { Metadata } from 'next';
import { isGeneralServerSide } from '@postitza/helpers/utils/is.general.server.side';
export const metadata: Metadata = {
  title: `${isGeneralServerSide() ? 'PostitZA' : 'PostitZA'} Billing`,
  description: '',
};
export default async function Page() {
  return (
    <div className="bg-newBgColorInner flex-1 flex-col flex p-[20px] gap-[12px]">
      <BillingComponent />
    </div>
  );
}
