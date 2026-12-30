import { DocumentNode, FieldNode, OperationDefinitionNode, parse } from 'graphql';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { GroupEntity } from '../src/groups/entities/group.entity';
import { UserEntity } from '../src/users/models/user.entity';
import { TestContextHelper } from './utils';

/** Who calls the operation, from the point of view of the group it concerns. */
export const ACCESS_PROFILES = [
  'anonymous',
  'member',
  'manager',
  'managerOfAnotherGroup',
  'superAdmin',
] as const;
export type AccessProfile = typeof ACCESS_PROFILES[number];

export const EVERYONE: readonly AccessProfile[] = ACCESS_PROFILES;

export type GroupRight = 'GroupAdmin' | 'ContractAdmin' | 'Membership' | 'Messages';

export interface AccessContext {
  helper: TestContextHelper;
  generators: DatasetGenerators;
  /** group concerned by the operation */
  group: GroupEntity;
}

export interface AccessRule {
  query: string;
  /** Creates the data the operation needs, and returns its variables. */
  variables: (
    context: AccessContext,
  ) => Record<string, unknown> | Promise<Record<string, unknown>>;
  /** Every other profile must be refused. */
  allowed: readonly AccessProfile[];
  /** Right of the two managers in their group (GroupAdmin by default). */
  managerRight?: GroupRight;
  /** After a refusal: checks that nothing changed. */
  expectUnchanged?: (context: AccessContext) => Promise<void>;
}

const DENIED_MESSAGE = /Unauthorized|Forbidden|not admin of|cannot (access|update)|not allowed/i;

const getRootFields = (document: DocumentNode): string[] =>
  document.definitions
    .filter(
      (definition): definition is OperationDefinitionNode =>
        definition.kind === 'OperationDefinition',
    )
    .flatMap(({ selectionSet }) => selectionSet.selections)
    .filter((selection): selection is FieldNode => selection.kind === 'Field')
    .map(({ name }) => name.value);

const genCaller = async (
  { generators, group }: AccessContext,
  profile: AccessProfile,
  right: GroupRight,
): Promise<UserEntity | undefined> => {
  if (profile === 'anonymous') return undefined;
  if (profile === 'superAdmin') return generators.genUser({ rights: [0] });

  const user = await generators.genUser({ rights: [] });
  await generators.genUserGroup({
    userIdOrEntity: user,
    groupIdOrEntity:
      profile === 'managerOfAnotherGroup' ? await generators.genGroup({}) : group,
    rights: profile === 'member' ? [] : [{ right }],
  });
  return user;
};

/**
 * Checks who may call a GraphQL operation: one test per profile, each on a new group.
 * `operations-access.e2e-spec.ts` requires it for every new operation.
 */
export const describeAccess = (
  operation: string,
  getHelper: () => TestContextHelper,
  { query, variables, allowed, managerRight = 'GroupAdmin', expectUnchanged }: AccessRule,
) => {
  describe(`access to ${operation}`, () => {
    let generators: DatasetGenerators;

    beforeAll(async () => {
      generators = await getHelper().getGenerators();
    });

    it.each(
      ACCESS_PROFILES.map((profile): [string, AccessProfile] => [
        allowed.includes(profile) ? 'allows' : 'denies',
        profile,
      ]),
    )('%s %s', async (_, profile) => {
      expect(getRootFields(parse(query))).toEqual([operation]);

      const helper = getHelper();
      const context = { helper, generators, group: await generators.genGroup({}) };
      const operationVariables = await variables(context);
      const caller = await genCaller(context, profile, managerRight);

      const { data, errors } = await helper
        .createApolloClient(caller)
        .query({ query, variables: operationVariables });

      if (allowed.includes(profile)) {
        expect(errors).toBeUndefined();
        expect(data).toHaveProperty(operation);
        return;
      }
      // a nullable operation answers null besides the error
      Object.values(data ?? {}).forEach((value) => expect(value).toBeNull());
      expect(errors?.[0]?.message).toMatch(DENIED_MESSAGE);
      await expectUnchanged?.(context);
    });
  });
};
