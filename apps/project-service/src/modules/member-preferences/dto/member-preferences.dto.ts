import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class UpdateMemberPreferencesDto {
  @ApiPropertyOptional({ description: 'Assign new issues to yourself by default' })
  @IsBoolean()
  @IsOptional()
  autoAssignOnCreate?: boolean;

  @ApiPropertyOptional({
    description:
      'Assign an unassigned issue to yourself when you move it to a started status',
  })
  @IsBoolean()
  @IsOptional()
  autoAssignOnStart?: boolean;
}
