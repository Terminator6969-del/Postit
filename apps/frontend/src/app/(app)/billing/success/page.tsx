// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { CheckoutSuccess } from '@postitza/frontend/components/billing/checkout.return';
import { readCheckoutReturnId } from '@postitza/frontend/components/billing/checkout.session';

// Keep checkout returns outside the site layout: its legacy `check` handler
// runs separately, and its initial-plan prompt can replace the route contents.
export default async function BillingSuccessPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <CheckoutSuccess checkoutId={readCheckoutReturnId(await searchParams)} />
  );
}
