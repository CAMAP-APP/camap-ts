import { ForbiddenException, NotFoundException, UseGuards } from '@nestjs/common';
import { Args, Int, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { GqlAuthGuard } from '../../common/guards/gql-auth.guard';
import { UserEntity } from '../../users/models/user.entity';
import { SubscriptionContractData } from './subscription-contract.interface';
import { SubscriptionContractFile } from './subscription-contract-file.type';
import { SubscriptionContractPdfRenderer } from './subscription-contract-pdf.renderer';
import { SubscriptionContractService } from './subscription-contract.service';

/** "Légumes 2026" + "Marc Lefebvre" => "contrat-legumes-2026-marc-lefebvre.pdf" */
export const buildContractFileName = (data: SubscriptionContractData): string => {
  const slug = [data.catalog.name, data.members[0]?.name ?? `${data.subscriptionId}`]
    .join('-')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const prefix = data.kind === 'orderForm' ? 'bon-de-commande' : 'contrat';
  return `${prefix}-${slug || data.subscriptionId}.pdf`;
};

/**
 * Printable PDF contract of a CSA subscription (mantis #332)
 */
@UseGuards(GqlAuthGuard)
@Resolver()
export class SubscriptionContractResolver {
  constructor(
    private readonly subscriptionContractService: SubscriptionContractService,
    private readonly pdfRenderer: SubscriptionContractPdfRenderer,
  ) {}

  @Query(() => SubscriptionContractFile)
  async subscriptionContract(
    @CurrentUser() currentUser: UserEntity,
    @Args({ name: 'subscriptionId', type: () => Int }) subscriptionId: number,
  ): Promise<SubscriptionContractFile> {
    const subscription = await this.subscriptionContractService.findSubscription(subscriptionId);
    if (!subscription) throw new NotFoundException();
    if (!(await this.subscriptionContractService.canAccess(currentUser, subscription))) {
      throw new ForbiddenException();
    }
    if (!(await this.subscriptionContractService.isEnabled(subscription))) {
      throw new ForbiddenException('La génération du contrat PDF n’est pas activée pour ce catalogue.');
    }

    const data = await this.subscriptionContractService.buildContractData(subscription, new Date());
    const pdf = await this.pdfRenderer.render(data);

    return { fileName: buildContractFileName(data), contentBase64: pdf.toString('base64') };
  }
}
