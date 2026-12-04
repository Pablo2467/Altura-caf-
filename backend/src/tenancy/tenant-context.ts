import { Injectable } from '@nestjs/common';
import { AsyncLocalStorage } from 'node:async_hooks';

interface TenantScope {
  readonly organizationId: number;
}

@Injectable()
export class TenantContext {
  private readonly storage =
    new AsyncLocalStorage<TenantScope>();

  
  run<T>(
    organizationId: number,
    callback: () => T,
  ): T {
    if (
      !Number.isSafeInteger(organizationId) ||
      organizationId <= 0 ||
      organizationId > 2147483647
    ) {
      throw new Error(
        'Invalid organization context',
      );
    }

    const current = this.storage.getStore();

    if (
      current &&
      current.organizationId !== organizationId
    ) {
      throw new Error(
        'Cross-organization context change is forbidden',
      );
    }

    const scope: TenantScope = Object.freeze({
      organizationId,
    });

    return this.storage.run(
      scope,
      callback,
    );
  }

  getOrganizationId(): number {
    const scope = this.storage.getStore();

    if (!scope) {
      throw new Error(
        'Organization context is required',
      );
    }

    return scope.organizationId;
  }



  hasContext(): boolean {
    return this.storage.getStore() !== undefined;
  }
}
