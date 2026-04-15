import { IsString, MinLength, MaxLength } from 'class-validator';

export class GuestDto {
  @IsString()
  @MinLength(2)
  @MaxLength(20)
  nickname: string;

  @IsString()
  inviteCode: string;
}
