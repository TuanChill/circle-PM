import { EntityManager } from '@mikro-orm/core';
import { BadRequestException, Injectable } from '@nestjs/common';
import { UpdateMemberPreferencesDto } from './dto/member-preferences.dto';
import { MemberPreference } from '../../data-access';

export interface MemberPreferencesView {
  autoAssignOnCreate: boolean;
  autoAssignOnStart: boolean;
}

const DEFAULTS: MemberPreferencesView = {
  autoAssignOnCreate: false,
  autoAssignOnStart: false,
};

@Injectable()
export class MemberPreferencesService {
  constructor(private readonly em: EntityManager) {}

  /** Returns persisted preferences, or defaults when the member never saved any. */
  async get(memberId: string): Promise<MemberPreferencesView> {
    const row = await this.em.findOne(MemberPreference, { memberId });
    return row
      ? {
          autoAssignOnCreate: row.autoAssignOnCreate,
          autoAssignOnStart: row.autoAssignOnStart,
        }
      : { ...DEFAULTS };
  }

  async update(
    memberId: string,
    dto: UpdateMemberPreferencesDto,
  ): Promise<MemberPreferencesView> {
    if (dto.autoAssignOnCreate === undefined && dto.autoAssignOnStart === undefined) {
      throw new BadRequestException('At least one preference is required');
    }
    const row =
      (await this.em.findOne(MemberPreference, { memberId })) ??
      new MemberPreference({ memberId });
    if (dto.autoAssignOnCreate !== undefined)
      row.autoAssignOnCreate = dto.autoAssignOnCreate;
    if (dto.autoAssignOnStart !== undefined)
      row.autoAssignOnStart = dto.autoAssignOnStart;
    this.em.persist(row);
    await this.em.flush();
    return {
      autoAssignOnCreate: row.autoAssignOnCreate,
      autoAssignOnStart: row.autoAssignOnStart,
    };
  }
}
