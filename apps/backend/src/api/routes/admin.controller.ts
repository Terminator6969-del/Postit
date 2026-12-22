// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import {
  BadRequestException,
  Controller,
  Get,
  HttpException,
  Query,
} from '@nestjs/common';
import { GetUserFromRequest } from '@postitza/nestjs-libraries/user/user.from.request';
import { User } from '@prisma/client';
import { ApiTags } from '@nestjs/swagger';
import { ErrorsService } from '@postitza/nestjs-libraries/database/prisma/errors/errors.service';
import { AdminStatsService } from '@postitza/nestjs-libraries/database/prisma/admin-stats/admin-stats.service';
import { AiUsageService } from '@postitza/nestjs-libraries/database/prisma/ai-usage/ai.usage.service';
import { UsersService } from '@postitza/nestjs-libraries/database/prisma/users/users.service';
import dayjs from 'dayjs';

@ApiTags('Admin')
@Controller('/admin')
export class AdminController {
  constructor(
    private _errorsService: ErrorsService,
    private _adminStatsService: AdminStatsService,
    private _usersService: UsersService,
    private _aiUsageService: AiUsageService
  ) {}

  private assertSuperAdmin(user: User) {
    if (!user?.isSuperAdmin) {
      throw new HttpException('Unauthorized', 400);
    }
  }

  @Get('/errors')
  async listErrors(
    @GetUserFromRequest() user: User,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('platform') platform?: string,
    @Query('email') email?: string,
    @Query('unknownFirst') unknownFirst?: string
  ) {
    this.assertSuperAdmin(user);
    return this._errorsService.listErrors({
      page: page ? parseInt(page, 10) : 0,
      limit: limit ? parseInt(limit, 10) : 20,
      platform: platform || undefined,
      email: email || undefined,
      unknownFirst: unknownFirst === 'true' || unknownFirst === '1',
    });
  }

  @Get('/errors/platforms')
  async listPlatforms(@GetUserFromRequest() user: User) {
    this.assertSuperAdmin(user);
    return this._errorsService.listPlatforms();
  }

  @Get('/stats')
  async getStats(
    @GetUserFromRequest() user: User,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('unknownOnly') unknownOnly?: string
  ) {
    this.assertSuperAdmin(user);

    const fromDate = from ? dayjs(from) : dayjs().subtract(30, 'day');
    const toDate = to ? dayjs(to) : dayjs();

    return this._adminStatsService.getStats({
      from: fromDate.startOf('day').toDate(),
      to: toDate.endOf('day').toDate(),
      unknownOnly: unknownOnly === 'true' || unknownOnly === '1',
    });
  }

  @Get('/users')
  async listUsers(
    @GetUserFromRequest() user: User,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string
  ) {
    this.assertSuperAdmin(user);

    const pageNumber = Math.max(parseInt(page || '0', 10) || 0, 0);
    const limitNumber = Math.min(Math.max(parseInt(limit || '25', 10) || 25, 1), 100);

    const result = await this._usersService.listUsersForAdmin({
      search: search?.trim().slice(0, 120) || undefined,
      page: pageNumber,
      limit: limitNumber,
    });

    return { ...result, page: pageNumber, limit: limitNumber };
  }

  @Get('/ai-usage')
  async getAiUsage(
    @GetUserFromRequest() user: User,
    @Query('from') from?: string,
    @Query('to') to?: string
  ) {
    this.assertSuperAdmin(user);
    const fromDate = from ? dayjs(from) : dayjs().subtract(7, 'day');
    const toDate = to ? dayjs(to) : dayjs();
    if (!fromDate.isValid() || !toDate.isValid()) {
      throw new BadRequestException('from and to must be valid dates');
    }
    if (fromDate.isAfter(toDate)) {
      throw new BadRequestException('from must not be after to');
    }
    return this._aiUsageService.getSummary({
      from: fromDate.startOf('day').toDate(),
      to: toDate.endOf('day').toDate(),
    });
  }
}
