import { Module } from '@nestjs/common';
import { SummaryModule } from '../summary/summary.module.js';
import { TransactionsModule } from '../transactions/transactions.module.js';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';

@Module({
  imports: [TransactionsModule, SummaryModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
