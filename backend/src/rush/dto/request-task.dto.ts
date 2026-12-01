import { IsIn } from 'class-validator';
import { ServiceTaskType } from '@prisma/client';

export class RequestTaskDto {
  @IsIn([
    ServiceTaskType.ATTENTION,
    ServiceTaskType.REQUEST_BILL,
  ])
  type:
    | typeof ServiceTaskType.ATTENTION
    | typeof ServiceTaskType.REQUEST_BILL;
}