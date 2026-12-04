
import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import type {
  CallHandler,
  ExecutionContext,
  NestInterceptor,
} from '@nestjs/common';

import { Observable } from 'rxjs';

import {
  TenantContext,
} from './tenant-context.js';

interface TenantRequest {
  user?: {
    id: number;
    organizationId: number;
  };
}

@Injectable()
export class TenantInterceptor
  implements NestInterceptor {

  constructor(
    private readonly tenant: TenantContext,
  ) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {

    if (context.getType() !== 'http') {
      return next.handle();
    }

    const request = context
      .switchToHttp()
      .getRequest<TenantRequest>();

    const user = request.user;

    // Las rutas publicas se resolveran
    // mediante sus propios mecanismos
    // de identificacion empresarial.

    if (!user) {
      return next.handle();
    }

    const organizationId =
      user.organizationId;

    if (
      !Number.isSafeInteger(organizationId) ||
      organizationId <= 0 ||
      organizationId > 2147483647
    ) {
      throw new UnauthorizedException(
        'Invalid organization context',
      );
    }

    return new Observable((subscriber) =>
      this.tenant.run(
        organizationId,
        () => next.handle().subscribe(subscriber),
      ),
    );
  }
}
