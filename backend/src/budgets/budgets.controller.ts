import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../auth/decorators/current-user.decorator.js';
import { SummaryQueryDto } from '../summary/dto/summary.dto.js';
import { BudgetsService } from './budgets.service.js';
import { CreateBudgetDto, UpdateBudgetDto } from './dto/budget.dto.js';

@ApiTags('budgets')
@ApiBearerAuth()
@Controller('budgets')
export class BudgetsController {
  constructor(private service: BudgetsService) {}

  @Get() list(@CurrentUser() u: AuthUser, @Query() q: SummaryQueryDto) {
    return this.service.list(u, q);
  }

  @Post() upsert(@CurrentUser() u: AuthUser, @Body() dto: CreateBudgetDto) {
    return this.service.upsert(u, dto);
  }

  @Put(':id') update(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateBudgetDto) {
    return this.service.update(u, id, dto);
  }

  @Delete(':id') @HttpCode(204) remove(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(u, id);
  }
}
