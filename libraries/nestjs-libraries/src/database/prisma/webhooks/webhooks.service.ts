// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { Injectable, NotFoundException } from '@nestjs/common';
import { WebhooksRepository } from '@postitza/nestjs-libraries/database/prisma/webhooks/webhooks.repository';
import { WebhooksDto } from '@postitza/nestjs-libraries/dtos/webhooks/webhooks.dto';
import { signedWebhookHeaders } from '@postitza/nestjs-libraries/database/prisma/webhooks/webhook.signature';
import { getSsrfSafeDispatcher } from '@postitza/nestjs-libraries/dtos/webhooks/ssrf.safe.dispatcher';

@Injectable()
export class WebhooksService {
  constructor(private _webhooksRepository: WebhooksRepository) {}

  getTotal(orgId: string) {
    return this._webhooksRepository.getTotal(orgId);
  }

  getWebhooks(orgId: string) {
    return this._webhooksRepository.getWebhooks(orgId);
  }

  createWebhook(orgId: string, body: WebhooksDto) {
    return this._webhooksRepository.createWebhook(orgId, body);
  }

  deleteWebhook(orgId: string, id: string) {
    return this._webhooksRepository.deleteWebhook(orgId, id);
  }

  getWebhookById(orgId: string, id: string) {
    return this._webhooksRepository.getWebhookById(orgId, id);
  }

  ensureSecret(id: string) {
    return this._webhooksRepository.ensureSecret(id);
  }

  recordDelivery(data: {
    webhookId: string;
    organizationId: string;
    event: string;
    statusCode?: number;
    ok: boolean;
    error?: string;
    durationMs?: number;
  }) {
    return this._webhooksRepository.recordDelivery(data);
  }

  getDeliveries(orgId: string, webhookId: string) {
    return this._webhooksRepository.getDeliveries(orgId, webhookId);
  }

  // The "send a test" button: same signature, same dispatcher and same delivery
  // log as a real post, so a customer can verify their endpoint before trusting
  // us with a live channel. Never throws — the result is the report.
  async testWebhook(orgId: string, id: string) {
    const webhook = await this._webhooksRepository.getWebhookById(orgId, id);
    if (!webhook) {
      throw new NotFoundException('Webhook not found');
    }

    const body = JSON.stringify([
      {
        id: 'test-post',
        content: '<p>This is a test webhook from PostitZA</p>',
        publishDate: new Date().toISOString(),
        releaseURL: null,
        state: 'PUBLISHED',
        integration: {
          id: 'test-integration',
          name: 'Test channel',
          providerIdentifier: 'instagram',
        },
      },
    ]);

    const secret = await this._webhooksRepository.ensureSecret(id);
    const { headers } = signedWebhookHeaders(secret, body);
    const startedAt = Date.now();

    try {
      const response = await fetch(webhook.url, {
        method: 'POST',
        headers,
        body,
        // @ts-ignore - undici option, not in lib.dom fetch types
        dispatcher: getSsrfSafeDispatcher(),
      });

      const result = {
        ok: response.ok,
        statusCode: response.status,
        durationMs: Date.now() - startedAt,
      };

      await this._webhooksRepository
        .recordDelivery({
          webhookId: id,
          organizationId: orgId,
          event: 'webhook.test',
          statusCode: result.statusCode,
          ok: result.ok,
          error: result.ok ? undefined : `Endpoint answered ${result.statusCode}`,
          durationMs: result.durationMs,
        })
        .catch(() => undefined);

      return result;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Request failed';

      await this._webhooksRepository
        .recordDelivery({
          webhookId: id,
          organizationId: orgId,
          event: 'webhook.test',
          ok: false,
          error: message,
          durationMs: Date.now() - startedAt,
        })
        .catch(() => undefined);

      return { ok: false, error: message };
    }
  }
}
