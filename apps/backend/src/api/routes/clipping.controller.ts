// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Organization } from '@prisma/client';
import { GetOrgFromRequest } from '@postitza/nestjs-libraries/user/org.from.request';
import { ClippingService } from '@postitza/nestjs-libraries/database/prisma/clipping/clipping.service';
import { ClippingDto } from '@postitza/nestjs-libraries/dtos/clipping/clipping.dto';

@ApiTags('Clipping')
@Controller('/clipping')
export class ClippingController {
  constructor(private _clippingService: ClippingService) {}

  @Post('/')
  startClipping(
    @GetOrgFromRequest() org: Organization,
    @Body() body: ClippingDto
  ) {
    return this._clippingService.startClipping(org, body);
  }

  @Get('/')
  getClippings(
    @GetOrgFromRequest() org: Organization,
    @Query('page') page: number
  ) {
    return this._clippingService.getClippings(org.id, page);
  }

  @Get('/:id')
  getClipping(@GetOrgFromRequest() org: Organization, @Param('id') id: string) {
    return this._clippingService.getClipping(org.id, id);
  }
}
