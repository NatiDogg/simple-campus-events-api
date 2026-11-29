import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601, IsNotEmpty, IsString } from 'class-validator';

export class CreateSessionDto {
  @ApiProperty({ example: 'Intro to NestJS Guards' })
  @IsString()
  @IsNotEmpty()
  title!: string;

  @ApiProperty({ example: '2026-12-15T09:30:00.000Z' })
  @IsISO8601()
  startsAt!: string;

  @ApiProperty({ example: '2026-12-15T11:00:00.000Z' })
  @IsISO8601()
  endsAt!: string;

  @ApiProperty({ example: 'Room 204' })
  @IsString()
  @IsNotEmpty()
  room!: string;
}