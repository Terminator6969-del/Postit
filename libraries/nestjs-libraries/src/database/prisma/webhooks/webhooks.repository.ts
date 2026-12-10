// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { PrismaRepository } from '@postitza/nestjs-libraries/database/prisma/prisma.service';
import { Injectable } from '@nestjs/common';
import { WebhooksDto } from '@postitza/nestjs-libraries/dtos/webhooks/webhooks.dto';
import { v4 as uuidv4 } from 'uuid';
import { generateWebhookSecret } from '@postitza/nestjs-libraries/database/prisma/webhooks/webhook.signature';

@Injectable()
export class WebhooksRepository {
  constructor(private _webhooks: PrismaRepository<'webhooks' | 'webhookDelivery'>) {}

  getTotal(orgId: string) {
    return this._webhooks.model.webhooks.count({
      where: {
        organizationId: orgId,
        deletedAt: null,
      },
    });
  }

  getWebhooks(orgId: string) {
    return this._webhooks.model.webhooks.findMany({
      where: {
        organizationId: orgId,
        deletedAt: null,
      },
      include: {
        integrations: {
          select: {
            integration: {
              select: {
                id: true,
                picture: true,
                name: true,
              },
            },
          },
        },
      },
    });
  }

  deleteWebhook(orgId: string, id: string) {
    return this._webhooks.model.webhooks.update({
      where: {
        id,
        organizationId: orgId,
      },
      data: {
        deletedAt: new Date(),
      },
    });
  }

  getWebhookById(orgId: string, id: string) {    return this._webhooks.model.webhooks.findFirst({
      where: {
        id,
        organizationId: orgId,
        deletedAt: null,
      },
    });
  }

  // Rows created before signing existed have no secret. Generate and persist
  // one on first use so every delivery from now on is verifiable.
  async ensureSecret(id: string) {
    const existing = await this._webhooks.model.webhooks.findUnique({
      where: { id },
      select: { secret: true },
    });

    if (existing?.secret) {
      return existing.secret;
    }

    const secret = generateWebhookSecret();
    await this._webhooks.model.webhooks.update({
      where: { id },
      data: { secret },
    });

    return secret;
  }

  // Called from the delivery path, which must never throw: a failed log write
  // cannot fail a publish that already happened.
  recordDelivery(data: {
    webhookId: string;
    organizationId: string;
    event: string;
    statusCode?: number;
    ok: boolean;
    error?: string;
    durationMs?: number;
  }) {
    return this._webhooks.model.webhookDelivery.create({ data });
  }

  getDeliveries(orgId: string, webhookId: string) {
    return this._webhooks.model.webhookDelivery.findMany({
      where: { organizationId: orgId, webhookId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }

  async createWebhook(orgId: string, body: WebhooksDto) {
    const { id } = await this._webhooks.model.webhooks.upsert({
      where: {
        id: body.id || uuidv4(),
        organizationId: orgId,
      },
      create: {
        organizationId: orgId,
        url: body.url,
        name: body.name,
        secret: generateWebhookSecret(),
      },
      update: {
        url: body.url,
        name: body.name,
      },
    });

    await this._webhooks.model.webhooks.update({
      where: {
        id,
        organizationId: orgId,
      },
      data: {
        integrations: {
          deleteMany: {},
          create: body.integrations.map((integration) => ({
            integrationId: integration.id,
          })),
        },
      },
    });

    return { id };
  }
}
