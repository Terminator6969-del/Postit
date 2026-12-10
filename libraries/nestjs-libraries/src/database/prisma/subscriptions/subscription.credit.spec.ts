import type { Organization } from '@prisma/client';
import { HttpException } from '@nestjs/common';
import type { SubscriptionRepository } from './subscription.repository';
import type { IntegrationService } from '../integrations/integration.service';
import type { OrganizationService } from '../organizations/organization.service';
import { SubscriptionService } from './subscription.service';

jest.mock('../integrations/integration.service', () => ({
  IntegrationService: class {},
}));
jest.mock('../organizations/organization.service', () => ({
  OrganizationService: class {},
}));

const org = {
  id: 'org-1',
  subscription: { subscriptionTier: 'ULTIMATE', createdAt: new Date() },
} as unknown as Organization;

function setup(used: number) {
  const chargeCredits = jest.fn().mockResolvedValue({ id: 'charge-1' });
  const refundCredits = jest.fn().mockResolvedValue({ count: 1 });
  const repository = {
    getCreditsFrom: jest.fn().mockResolvedValue(used),
    chargeCredits,
    refundCredits,
  } as unknown as SubscriptionRepository;

  const service = new SubscriptionService(
    repository,
    {} as IntegrationService,
    {} as OrganizationService
  );

  return { service, chargeCredits, refundCredits };
}

describe('charging for AI actions', () => {
  it('books the action against the shared pool at its listed price', async () => {
    const { service, chargeCredits } = setup(0);

    await expect(service.chargeAction(org, 'ai_text')).resolves.toBe('charge-1');
    expect(chargeCredits).toHaveBeenCalledWith(
      expect.any(String),
      'org-1',
      'ai_text',
      1
    );

    await service.chargeAction(org, 'ai_image');
    expect(chargeCredits).toHaveBeenLastCalledWith(
      expect.any(String),
      'org-1',
      'ai_images',
      3
    );
  });

  it('refuses the work when the balance cannot cover it', async () => {
    // ULTIMATE carries 1 200 credits; 1 199 used leaves 1, and a 3-credit
    // image must be refused rather than overdraw the month.
    const { service, chargeCredits } = setup(1199);

    await expect(service.chargeAction(org, 'ai_image')).rejects.toBeInstanceOf(
      HttpException
    );
    expect(chargeCredits).not.toHaveBeenCalled();
  });

  it('is idempotent enough to refund a failed charge once', async () => {
    const { service, refundCredits } = setup(0);

    const id = await service.chargeAction(org, 'agent_message');
    await service.refundAction('org-1', id);

    expect(refundCredits).toHaveBeenCalledWith('org-1', 'charge-1');
  });
});
