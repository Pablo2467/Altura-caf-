import { Global, Module } from '@nestjs/common';

import { APP_INTERCEPTOR } from '@nestjs/core';

import { TenantContext } from './tenant-context.js';

import { TenantInterceptor } from './tenant.interceptor.js';

@Global()
@Module({
  providers: [
    TenantContext,

    {
      provide: APP_INTERCEPTOR,
      useClass: TenantInterceptor,
    },
  ],

  exports: [TenantContext],
})
export class TenantModule {}
