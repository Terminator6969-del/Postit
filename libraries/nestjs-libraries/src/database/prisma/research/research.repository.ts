// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Injectable } from '@nestjs/common';
import { PrismaRepository } from '@postitza/nestjs-libraries/database/prisma/prisma.service';
import {
  ResearchReport,
  ResearchScript,
} from '@postitza/nestjs-libraries/research/research.types';

@Injectable()
export class ResearchRepository {
  constructor(
    private _research: PrismaRepository<'researchRun'>,
    private _scripts: PrismaRepository<'researchScript'>
  ) {}

  async list(organizationId: string) {
    return this._research.model.researchRun.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: {
        scripts: {
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
      },
    });
  }

  async get(organizationId: string, id: string) {
    return this._research.model.researchRun.findFirst({
      where: { id, organizationId },
      include: {
        scripts: {
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
      },
    });
  }

  async create(values: {
    organizationId: string;
    mode: string;
    input: string;
    websiteUrl: string | null;
    siteTitle: string | null;
    niche: string;
    report: ResearchReport;
  }) {
    return this._research.model.researchRun.create({
      data: {
        ...values,
        report: values.report as unknown as any,
      },
    });
  }

  async addScript(values: {
    researchId: string;
    outlierId: string;
    title: string;
    script: ResearchScript;
  }) {
    return this._scripts.model.researchScript.create({
      data: {
        ...values,
        script: values.script as unknown as any,
      },
    });
  }
}
