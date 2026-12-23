import { EntityManager } from '@mikro-orm/core';
import { ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from './jwt-auth.guard';
import { ApiKey, Member } from '../../../data-access';
import { hashApiKey, readApiKey } from '../../api-keys/api-key-token';
import { AuthenticatedMember } from '../strategies/jwt.strategy';

const LAST_USED_PRECISION_MS = 60_000;

/** Accepts a personal API key as the bearer token; anything else is handled as a JWT. */
@Injectable()
export class ApiKeyOrJwtAuthGuard extends JwtAuthGuard {
  constructor(
    reflector: Reflector,
    private readonly em: EntityManager,
  ) {
    super(reflector);
  }

  override canActivate(context: ExecutionContext) {
    if (context.getType() !== 'http') return super.canActivate(context);
    const request = context.switchToHttp().getRequest();
    const key = readApiKey(request.headers.authorization);
    if (!key) return super.canActivate(context);
    return this.authenticate(key).then((user) => {
      request.user = user;
      return true;
    });
  }

  private async authenticate(
    key: string,
  ): Promise<AuthenticatedMember & { apiKeyId: string }> {
    const apiKey = await this.em.findOne(ApiKey, { keyHash: hashApiKey(key) });
    const member = apiKey && (await this.em.findOne(Member, { id: apiKey.memberId }));
    if (!member) throw new UnauthorizedException('Invalid or revoked API key');

    const now = new Date();
    if (now.getTime() - (apiKey.lastUsedAt?.getTime() ?? 0) > LAST_USED_PRECISION_MS) {
      await this.em.nativeUpdate(ApiKey, { id: apiKey.id }, { lastUsedAt: now });
    }
    return {
      id: member.id,
      email: member.email,
      name: member.name,
      role: member.role,
      apiKeyId: apiKey.id,
    };
  }
}
