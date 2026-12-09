// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { CheckoutExit } from '@postitza/frontend/components/billing/checkout.return';

export default function BillingFailurePage() {
  return <CheckoutExit state="failure" />;
}
