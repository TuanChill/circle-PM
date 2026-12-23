import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

/** Rejects API-key callers, so a leaked key cannot create or revoke keys. */
@Injectable()
export class SessionOnlyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (context.switchToHttp().getRequest().user?.apiKeyId) {
      throw new ForbiddenException(
        'API keys can only be managed from a signed-in session',
      );
    }
    return true;
  }
}
