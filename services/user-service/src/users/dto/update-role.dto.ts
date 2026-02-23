import { IsEnum, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum Role {
  ADMIN = 'ADMIN',
  INSTRUCTOR = 'INSTRUCTOR',
  STUDENT = 'STUDENT',
}

export class UpdateRoleDto {
  @ApiProperty({
    description: 'New role for the user',
    enum: Role,
    example: Role.INSTRUCTOR,
  })
  @IsNotEmpty()
  @IsEnum(Role, { message: 'role must be one of: ADMIN, INSTRUCTOR, STUDENT' })
  role!: Role;
}
