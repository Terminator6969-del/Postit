// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaRepository } from '@postitza/nestjs-libraries/database/prisma/prisma.service';

@Injectable()
export class AiUsageRepository {
  constructor(
    private readonly _usage: PrismaRepository<'aiUsageEvent'>
  ) {}

  record(data: Prisma.AiUsageEventUncheckedCreateInput) {
    return this._usage.model.aiUsageEvent.create({ data });
  }

  list(from: Date, to: Date) {
    return this._usage.model.aiUsageEvent.findMany({
      where: { createdAt: { gte: from, lte: to } },
      orderBy: { createdAt: 'asc' },
      take: 50001,
    });
  }
}
