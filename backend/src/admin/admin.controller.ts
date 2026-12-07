import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { SummaryQueryDto } from '../summary/dto/summary.dto.js';
import { AdminService } from './admin.service.js';
import { AdminTransactionsQueryDto, QueryUsersDto, UpdateRoleDto, UpdateStatusDto } from './dto/admin.dto.js';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(private service: AdminService) {}

  @Get('users') users(@Query() q: QueryUsersDto) {
    return this.service.listUsers(q);
  }

  @Put('users/:id/role') updateRole(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.service.updateRole(admin, id, dto.rol);
  }

  @Patch('users/:id/status') updateStatus(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStatusDto,
  ) {
    return this.service.updateStatus(admin, id, dto.activo);
  }

  @Get('transactions') transactions(@Query() q: AdminTransactionsQueryDto) {
    return this.service.listTransactions(q);
  }

  @Get('summary') summary(@Query() q: SummaryQueryDto) {
    return this.service.globalSummary(q);
  }
}
