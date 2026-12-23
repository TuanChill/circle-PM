import { User } from '@app/common';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CreateApiKeyDto } from './api-key.dto';
import { ApiKeysService } from './api-keys.service';
import { SessionOnlyGuard } from './session-only.guard';

@ApiTags('API keys')
@Controller('api-keys')
@UseGuards(SessionOnlyGuard)
export class ApiKeysController {
  constructor(private readonly apiKeysService: ApiKeysService) {}

  @ApiOperation({ summary: 'List the API keys of the authenticated member' })
  @Get()
  findAll(@User('id') memberId: string) {
    return this.apiKeysService.findAll(memberId);
  }

  @ApiOperation({ summary: 'Create an API key; the key is only returned here' })
  @Post()
  create(@Body() dto: CreateApiKeyDto, @User('id') memberId: string) {
    return this.apiKeysService.create(dto, memberId);
  }

  @ApiOperation({ summary: 'Revoke an API key' })
  @Delete(':id')
  revoke(@Param('id', ParseUUIDPipe) id: string, @User('id') memberId: string) {
    return this.apiKeysService.revoke(id, memberId);
  }
}
