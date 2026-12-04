import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { MenuModule } from './menu/menu.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { BaristaModule } from './barista/barista.module.js';
import { ProductsModule } from './products/products.module.js';
import { UsersModule } from './users/users.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { DatabaseModule } from './database/database.module.js';
import { RushModule } from './rush/rush.module.js';
import { TableSessionsModule } from './table-sessions/table-sessions.module.js';
import { ProductionModule } from './production/production.module.js';
import { OperationsModule } from './operations/operations.module.js';
import { OrganizationsModule } from './organizations/organizations.module.js';
import { TenantModule } from './tenancy/tenant.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    MenuModule,
    OrdersModule,
    BaristaModule,
    ProductsModule,
    UsersModule,
    ReportsModule,
    DatabaseModule,
    RushModule,
    TableSessionsModule,
    ProductionModule,
    OperationsModule,
    OrganizationsModule,
    TenantModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
