import { IssuesService } from './issues.service';
import { Issue, Team } from '../../data-access';

jest.mock('@mikro-orm/core', () => ({ EntityManager: class {} }));
jest.mock('../../data-access', () => ({
  Issue: class {
    constructor(partial: object) {
      Object.assign(this, partial);
    }
  },
  IssueActivity: class {
    constructor(partial: object) {
      Object.assign(this, partial);
    }
  },
  Team: class {},
}));

describe('issue identifier allocation', () => {
  it.each([undefined, 'PROD-25'])(
    'reserves deleted identifiers when creating an issue with identifier %s',
    async (requestedIdentifier) => {
      const deleted = { identifier: 'PROD-25', deletedAt: new Date() };
      const persisted: any[] = [];
      const em = {
        findOne: jest.fn(async (entity, where, options) => {
          if (entity === Team) return { id: 'prod' };
          if (
            entity === Issue &&
            where.identifier === deleted.identifier &&
            options?.filters?.softDelete === false
          )
            return deleted;
          return null;
        }),
        find: jest.fn(async (entity, _where, options) =>
          entity === Issue && options?.filters?.softDelete === false ? [deleted] : [],
        ),
        persist: jest.fn((entity) => persisted.push(entity)),
        flush: jest.fn(async () => {
          if (
            persisted.some(
              (entity) =>
                entity instanceof Issue && entity.identifier === deleted.identifier,
            )
          ) {
            throw new Error(
              'duplicate key value violates unique constraint "issues_identifier_unique"',
            );
          }
        }),
      };
      const service = new IssuesService(
        em as never,
        { getAccessibleTeamIds: async () => ['prod'] } as never,
      );
      jest
        .spyOn(service as any, 'getWorkflowStatusMaps')
        .mockResolvedValue(new Map([['prod', new Map()]]));
      jest.spyOn(service as any, 'ensureSubscription').mockResolvedValue(undefined);
      jest
        .spyOn(service, 'findOne')
        .mockImplementation(async (identifier) => ({ identifier }) as never);

      await expect(
        service.create(
          { title: 'New issue', teamId: 'prod', identifier: requestedIdentifier },
          'member',
        ),
      ).resolves.toEqual({ identifier: 'PROD-26' });
    },
  );
});
