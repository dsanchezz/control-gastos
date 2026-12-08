import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../auth/decorators/current-user.decorator.js';
import { ByCategoryQueryDto, SummaryQueryDto, TrendQueryDto } from './dto/summary.dto.js';
import { SummaryService } from './summary.service.js';

@ApiTags('summary')
@ApiBearerAuth()
@Controller('summary')
export class SummaryController {
  constructor(private service: SummaryService) {}

  @Get() monthly(@CurrentUser() u: AuthUser, @Query() q: SummaryQueryDto) {
    return this.service.monthly(u, q);
  }

  @Get('trend') trend(@CurrentUser() u: AuthUser, @Query() q: TrendQueryDto) {
    return this.service.trend(u, q);
  }

  @Get('by-category') byCategory(@CurrentUser() u: AuthUser, @Query() q: ByCategoryQueryDto) {
    return this.service.byCategory(u, q);
  }
}
