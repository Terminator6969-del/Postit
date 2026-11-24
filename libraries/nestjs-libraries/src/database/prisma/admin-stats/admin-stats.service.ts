// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { Injectable } from '@nestjs/common';
import {
  AdminStatsRepository,
  OrgActivityParams,
  StatsParams,
} from '@postitza/nestjs-libraries/database/prisma/admin-stats/admin-stats.repository';

@Injectable()
export class AdminStatsService {
  constructor(private _adminStatsRepository: AdminStatsRepository) {}

  getStats(params: StatsParams) {
    return this._adminStatsRepository.getStats(params);
  }

  getOrgActivity(params: OrgActivityParams) {
    return this._adminStatsRepository.getOrgActivity(params);
  }
}
