import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsNotEmpty,
  IsString,
  MaxLength,
  Matches,
  MinLength,
  ValidateNested,
} from 'class-validator';

import {
  CreateBinnacleLinkDto,
  CreateBinnacleTaskDto,
} from '@modules/binnacles/application/dto/request/create-binnacle.dto';
import { NormalizeSpaces } from '@shared/application/decorators/transforms/normalize-spaces.decorator';
import { IsMeaningfulText } from '@shared/application/decorators/validators/is-meaningful-text.decorator';

export class UpdateBinnacleDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  @Matches(/^(?=.*[aeiouáéíóúü])(?!.*(.)\1{3,})(?!.*[bcdfghjklmnpqrstvwxyzñ]{6,})[\p{L}]+(?: [\p{L}]+)*$/iu, {
    message: 'El título solo admite letras y espacios, sin repeticiones ni texto aleatorio',
  })
  @NormalizeSpaces()
  name!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MinLength(50)
  @MaxLength(500)
  @NormalizeSpaces()
  @IsMeaningfulText()
  content!: string;

  @ApiProperty({ type: [CreateBinnacleTaskDto] })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CreateBinnacleTaskDto)
  tasks!: CreateBinnacleTaskDto[];

  @ApiProperty({ type: [CreateBinnacleLinkDto] })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CreateBinnacleLinkDto)
  links!: CreateBinnacleLinkDto[];
}
