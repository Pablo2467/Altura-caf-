import { IsIn } from 'class-validator';

export type CustomerRequestType = 'ATTENTION' | 'REQUEST_BILL';

export class CustomerRequestDto {
  @IsIn(['ATTENTION', 'REQUEST_BILL'])
  type: CustomerRequestType;
}
