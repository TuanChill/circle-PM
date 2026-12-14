import { User } from '@app/common';
import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UpdateMemberPreferencesDto } from './dto/member-preferences.dto';
import { MemberPreferencesService } from './member-preferences.service';

@ApiTags('Preferences')
@Controller('preferences')
export class MemberPreferencesController {
  constructor(private readonly preferences: MemberPreferencesService) {}

  @ApiOperation({ summary: 'Get personal workflow automation preferences' })
  @Get()
  get(@User('id') memberId: string) {
    return this.preferences.get(memberId);
  }

  @ApiOperation({ summary: 'Update personal workflow automation preferences' })
  @Patch()
  update(@User('id') memberId: string, @Body() dto: UpdateMemberPreferencesDto) {
    return this.preferences.update(memberId, dto);
  }
}
