// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Organization } from '@prisma/client';
import { CheckPolicies } from '@postitza/backend/services/auth/permissions/permissions.ability';
import {
  AuthorizationActions,
  Sections,
} from '@postitza/backend/services/auth/permissions/permission.exception.class';
import { GetOrgFromRequest } from '@postitza/nestjs-libraries/user/org.from.request';
import { ResearchService } from '@postitza/nestjs-libraries/research/research.service';
import {
  CreateResearchDto,
  CreateResearchScriptDto,
} from '@postitza/nestjs-libraries/dtos/research/create.research.dto';

@ApiTags('Research')
@Controller('/research')
export class ResearchController {
  constructor(private _researchService: ResearchService) {}

  @Get('/')
  @CheckPolicies([AuthorizationActions.Read, Sections.AI])
  list(@GetOrgFromRequest() org: Organization) {
    return this._researchService.listRuns(org.id);
  }

  @Post('/')
  @CheckPolicies([AuthorizationActions.Create, Sections.AI])
  create(@GetOrgFromRequest() org: Organization, @Body() body: CreateResearchDto) {
    return this._researchService.createRun(org, body);
  }

  @Get('/:id')
  @CheckPolicies([AuthorizationActions.Read, Sections.AI])
  get(@GetOrgFromRequest() org: Organization, @Param('id') id: string) {
    return this._researchService.getRun(org.id, id);
  }

  @Post('/:id/script')
  @CheckPolicies([AuthorizationActions.Create, Sections.AI])
  script(
    @GetOrgFromRequest() org: Organization,
    @Param('id') id: string,
    @Body() body: CreateResearchScriptDto
  ) {
    return this._researchService.createScript(org, id, body);
  }
}
