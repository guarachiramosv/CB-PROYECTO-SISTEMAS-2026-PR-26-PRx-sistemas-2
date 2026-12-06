import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty } from 'class-validator';

export class ResolveJoinRequestDto {
  @ApiProperty({ description: 'Rol asignado al aceptar la solicitud' })
  @IsNotEmpty()
  @Type(() => Number)
  @IsInt()
  repositoryRoleId!: number;

  @ApiProperty({ description: 'Función asignada al aceptar la solicitud' })
  @IsNotEmpty()
  @Type(() => Number)
  @IsInt()
  repositoryFunctionId!: number;
}
