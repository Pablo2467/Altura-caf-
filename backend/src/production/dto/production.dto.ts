import {
  IsBoolean,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateStationDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  nameEs: string;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  nameEn: string;

  @IsInt()
  @Min(1)
  @Max(180)
  targetMinutes: number;
}

export class AssignProductDto {
  @IsInt()
  @Min(1)
  productId: number;

  @IsInt()
  @Min(1)
  stationId: number;
}

export class AssignMemberDto {
  @IsInt()
  @Min(1)
  userId: number;

  @IsInt()
  @Min(1)
  stationId: number;

  @IsBoolean()
  assigned: boolean;
}
