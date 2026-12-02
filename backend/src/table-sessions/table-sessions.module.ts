import { Module } from '@nestjs/common';

import { TableSessionsService } from './table-sessions.service.js';

import { TableSessionsController } from './table-sessions.controller.js';

import { CustomerController } from './customer.controller.js';

@Module({
  controllers: [TableSessionsController, CustomerController],

  providers: [TableSessionsService],

  exports: [TableSessionsService],
})
export class TableSessionsModule {}
