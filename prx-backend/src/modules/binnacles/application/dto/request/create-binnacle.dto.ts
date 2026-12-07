import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Matches,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { NormalizeSpaces } from '@shared/application/decorators/transforms/normalize-spaces.decorator';
import { IsMeaningfulText } from '@shared/application/decorators/validators/is-meaningful-text.decorator';

export class CreateBinnacleTaskDto {
  @IsString()
  @IsNotEmpty()
  id!: string;

  @IsString()
  @IsNotEmpty({ message: 'El título de la tarea no puede estar vacío' })
  @MaxLength(250)
  title!: string;

  @IsBoolean()
  completed!: boolean;
}

export class CreateBinnacleLinkDto {
  @IsString()
  @IsNotEmpty()
  id!: string;

  @IsString()
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true },
    { message: 'El enlace debe ser una URL válida' },
  )
  @MaxLength(2048)
  url!: string;
}

export class CreateBinnacleDto {
  @ApiProperty({ example: 'Mi Bitácora' })
  @IsNotEmpty({ message: 'El título no puede estar vacío' })
  @IsString({ message: 'El título debe ser texto' })
  @MinLength(2, {
    message: ({ constraints }) =>
      `El título debe tener al menos ${constraints[0]} caracteres`,
  })
  @MaxLength(100, {
    message: ({ constraints }) =>
      `El título no puede exceder los ${constraints[0]} caracteres`,
  })
  @Matches(/^(?=.*[aeiouáéíóúü])(?!.*(.)\1{3,})(?!.*[bcdfghjklmnpqrstvwxyzñ]{6,})[\p{L}]+(?: [\p{L}]+)*$/iu, {
    message: 'El título solo admite letras y espacios, sin repeticiones ni texto aleatorio',
  })
  @NormalizeSpaces()
  name!: string;

  @ApiProperty({ example: 'Hoy hice...' })
  @IsNotEmpty({ message: 'El contenido no puede estar vacío' })
  @IsString({ message: 'El contenido debe ser texto' })
  @MinLength(50, {
    message: ({ constraints }) =>
      `El contenido debe tener al menos ${constraints[0]} caracteres`,
  })
  @MaxLength(500, {
    message: ({ constraints }) =>
      `El contenido no puede exceder los ${constraints[0]} caracteres`,
  })
  @NormalizeSpaces()
  @IsMeaningfulText()
  content!: string;

  @ApiProperty({ type: [CreateBinnacleTaskDto], required: false })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CreateBinnacleTaskDto)
  tasks: CreateBinnacleTaskDto[] = [];

  @ApiProperty({ type: [CreateBinnacleLinkDto], required: false })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CreateBinnacleLinkDto)
  links: CreateBinnacleLinkDto[] = [];
}
