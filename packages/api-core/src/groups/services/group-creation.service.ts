import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Transactional } from 'typeorm-transactional-cls-hooked';
import { PaymentTypeId } from '../../payments/interfaces';
import { GroupPlacesService } from '../../places/services/group-places.service';
import { UserEntity } from '../../users/models/user.entity';
import { GroupEntity } from '../entities/group.entity';
import { UserGroupEntity } from '../entities/user-group.entity';
import { CreateGroupInput } from '../inputs/create-group.input';
import { CreateGroupResult } from '../types/create-group-result.type';
import { RegOption } from '../types/interfaces';
import { UserRight } from './user-groups.service';

const VOLUNTEERS_MAIL_CONTENT = `<b>Rappel : Vous êtes inscrit·e à la permanence du [DATE_DISTRIBUTION],</b><br/>
Lieu de distribution : [LIEU_DISTRIBUTION]<br/>
<br/>
Voici la liste des bénévoles inscrits :<br/>
[LISTE_BENEVOLES]<br/>`;

const ALERT_MAIL_CONTENT = `Nous avons besoin de <b>bénévoles pour la permanence du [DATE_DISTRIBUTION]</b><br/>
Lieu de distribution : [LIEU_DISTRIBUTION]<br/>
Les roles suivants sont à pourvoir :<br/>
[ROLES_MANQUANTS]<br/>
Cliquez sur "calendrier des permanences" pour vous inscrire !`;

/** Settings of a new group, as `db.Group` of camap-hx: its administrators can change them. */
const DEFAULT_SETTINGS: Partial<GroupEntity> = {
  flags: 0,
  hasMembership: true,
  regOption: RegOption.WaitingList,
  allowedPaymentsType: [PaymentTypeId.cash, PaymentTypeId.check],
  checkOrder: '',
  currency: '€',
  currencyCode: 'EUR',
  vatRates: [
    { label: 'TVA alimentaire', value: 5.5 },
    { label: 'TVA standard', value: 20 },
  ],
  daysBeforeDutyPeriodsOpen: 60,
  daysAfterClosingBeforeHidingDutyPeriods: 30,
  volunteersMailDaysBeforeDutyPeriod: 4,
  volunteersMailContent: VOLUNTEERS_MAIL_CONTENT,
  vacantVolunteerRolesMailDaysBeforeDutyPeriod: 7,
  alertMailContent: ALERT_MAIL_CONTENT,
};

/** Without params, the right concerns every catalog. */
const CREATOR_RIGHTS: UserGroupEntity['rights'] = [
  UserRight.groupAdmin,
  UserRight.members,
  UserRight.messages,
  UserRight.catalogAdmin,
].map((right) => ({ right, params: null }));

/** Creation of a group by a super administrator: the access is checked by the resolver. */
@Injectable()
export class GroupCreationService {
  constructor(
    @InjectRepository(GroupEntity)
    private readonly groupsRepo: Repository<GroupEntity>,
    @InjectRepository(UserGroupEntity)
    private readonly userGroupsRepo: Repository<UserGroupEntity>,
    private readonly groupPlacesService: GroupPlacesService,
  ) {}

  /** The creator becomes the contact and the administrator of the group. */
  @Transactional()
  async create({ name, place }: CreateGroupInput, creator: UserEntity): Promise<CreateGroupResult> {
    const { id: groupId } = await this.groupsRepo.save(
      this.groupsRepo.create({ ...DEFAULT_SETTINGS, name, userId: creator.id, cdate: new Date() }),
    );
    await this.userGroupsRepo.insert({
      groupId,
      userId: creator.id,
      balance: 0,
      rights: CREATOR_RIGHTS,
    });
    const { location } = await this.groupPlacesService.create(groupId, place);
    return { groupId, location };
  }
}
