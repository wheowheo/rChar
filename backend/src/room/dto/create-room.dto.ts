import { IsEnum, IsOptional, IsInt, Min, Max } from 'class-validator';

export enum CreateRoomType {
  RANDOM_1V1 = 'RANDOM_1V1',
  VOICE_1V1 = 'VOICE_1V1',
  MULTI = 'MULTI',
}

export class CreateRoomDto {
  @IsEnum(CreateRoomType)
  type: CreateRoomType;

  @IsOptional()
  @IsInt()
  @Min(2)
  @Max(4)
  maxMembers?: number;
}
