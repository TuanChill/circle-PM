import { EntityManager } from '@mikro-orm/core';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { v7 } from 'uuid';
import { generateApiKey } from './api-key-token';
import { CreateApiKeyDto } from './api-key.dto';
import { ApiKey } from '../../data-access';

const MAX_KEYS_PER_MEMBER = 20;

@Injectable()
export class ApiKeysService {
  constructor(private readonly em: EntityManager) {}

  async findAll(memberId: string) {
    const keys = await this.em.find(
      ApiKey,
      { memberId },
      { orderBy: { createdAt: 'DESC' } },
    );
    return keys.map((key) => this.toResponse(key));
  }

  /** The returned `key` cannot be read again later. */
  async create(dto: CreateApiKeyDto, memberId: string) {
    if ((await this.em.count(ApiKey, { memberId })) >= MAX_KEYS_PER_MEMBER) {
      throw new BadRequestException(
        `You can have at most ${MAX_KEYS_PER_MEMBER} API keys. Revoke one first.`,
      );
    }
    const { key, keyHash, keyPrefix } = generateApiKey();
    const apiKey = new ApiKey({ id: v7(), memberId, name: dto.name, keyHash, keyPrefix });
    this.em.persist(apiKey);
    await this.em.flush();
    return { ...this.toResponse(apiKey), key };
  }

  async revoke(id: string, memberId: string) {
    const deleted = await this.em.nativeDelete(ApiKey, { id, memberId });
    if (!deleted) throw new NotFoundException(`API key ${id} not found`);
    return { success: true };
  }

  private toResponse(key: ApiKey) {
    return {
      id: key.id,
      name: key.name,
      keyPrefix: key.keyPrefix,
      lastUsedAt: key.lastUsedAt?.toISOString() ?? null,
      createdAt: key.createdAt.toISOString(),
    };
  }
}
