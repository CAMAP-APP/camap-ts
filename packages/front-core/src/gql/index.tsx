/* eslint-disable */
import { gql } from '@apollo/client';
import * as Apollo from '@apollo/client';
import * as ApolloReactHooks from '@apollo/client';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]?: Maybe<T[SubKey]> };
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]: Maybe<T[SubKey]> };
const defaultOptions = {} as const;
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: string;
  String: string;
  Boolean: boolean;
  Int: number;
  Float: number;
  /** A date-time string at UTC, such as 2019-12-03T09:54:33Z, compliant with the date-time format. */
  DateTime: any;
};

export type AddressSuggestion = {
  __typename?: 'AddressSuggestion';
  label: Scalars['String'];
  lat: Scalars['Float'];
  lng: Scalars['Float'];
};

export type AttachmentFileInput = {
  cid?: InputMaybe<Scalars['String']>;
  content: Scalars['String'];
  contentType: Scalars['String'];
  encoding: Scalars['String'];
  filename: Scalars['String'];
};

export type AttachmentUnion = EmbeddedImageAttachment | OtherAttachment;

export type AttendanceClassicContract = {
  __typename?: 'AttendanceClassicContract';
  catalog: Catalog;
  distributions: Array<Distribution>;
  subscriptions: Array<CsaSubscriptionType>;
};

export type AttendanceVariableContract = {
  __typename?: 'AttendanceVariableContract';
  catalog: Catalog;
  distribution: Distribution;
  subscriptions: Array<CsaSubscriptionType>;
};

export type Catalog = {
  __typename?: 'Catalog';
  documents: Array<EntityFile>;
  endDate: Scalars['DateTime'];
  group: Group;
  groupId: Scalars['Int'];
  id: Scalars['Int'];
  name: Scalars['String'];
  products: Array<Product>;
  startDate: Scalars['DateTime'];
  subscriptions: Array<CsaSubscriptionType>;
  subscriptionsCount: Scalars['Int'];
  type: CatalogType;
  user?: Maybe<Contact>;
  vendor: Vendor;
};

export type CatalogDistribution = {
  __typename?: 'CatalogDistribution';
  distributionId?: Maybe<Scalars['Int']>;
  end: Scalars['DateTime'];
  lock?: Maybe<CatalogDistributionLock>;
  multiDistribId: Scalars['Int'];
  ordersCount: Scalars['Int'];
  placeName: Scalars['String'];
  start: Scalars['DateTime'];
};

export enum CatalogDistributionLock {
  INVALID_ORDER_DATES = 'INVALID_ORDER_DATES',
  NO_ORDER_DATES = 'NO_ORDER_DATES',
  PAST = 'PAST',
  REFUND = 'REFUND',
  SUBSCRIPTIONS = 'SUBSCRIPTIONS'
}

export type CatalogDistributions = {
  __typename?: 'CatalogDistributions';
  alternatingSubscriptionsCount: Scalars['Int'];
  catalogId: Scalars['Int'];
  catalogMinOrdersTotal: Scalars['Float'];
  contact?: Maybe<CatalogDistributionsContact>;
  distributions: Array<CatalogDistribution>;
  hasCommittedDates: Scalars['Boolean'];
  hasSubscriptions: Scalars['Boolean'];
  isClassic: Scalars['Boolean'];
  vendorName: Scalars['String'];
};

export type CatalogDistributionsContact = {
  __typename?: 'CatalogDistributionsContact';
  email: Scalars['String'];
  name: Scalars['String'];
};

export type CatalogForm = {
  __typename?: 'CatalogForm';
  catalogMinOrdersTotal: Scalars['Float'];
  contactId?: Maybe<Scalars['Int']>;
  contractPdfEnabled: Scalars['Boolean'];
  description?: Maybe<Scalars['String']>;
  displayPricesOnGroupPage: Scalars['Boolean'];
  distribMinOrdersTotal: Scalars['Float'];
  endDate: Scalars['String'];
  firstDistribId?: Maybe<Scalars['Int']>;
  firstDistributionDay?: Maybe<Scalars['String']>;
  id?: Maybe<Scalars['Int']>;
  lastDistributionDay?: Maybe<Scalars['String']>;
  members: Array<CatalogFormMember>;
  multiDistribs: Array<CatalogFormMultiDistrib>;
  name: Scalars['String'];
  notifyContactOnOrderEnd: Scalars['Boolean'];
  notifyVendorOnOrderEnd: Scalars['Boolean'];
  orderEndHoursBeforeDistrib?: Maybe<Scalars['Int']>;
  orderStartDaysBeforeDistrib?: Maybe<Scalars['Int']>;
  paymentsClosed?: Maybe<Scalars['Boolean']>;
  startDate: Scalars['String'];
  stockManagement: Scalars['Boolean'];
  type: CatalogType;
  usersCanOrder: Scalars['Boolean'];
  vendorCity: Scalars['String'];
  vendorName: Scalars['String'];
};

export type CatalogFormMember = {
  __typename?: 'CatalogFormMember';
  firstName: Scalars['String'];
  firstName2?: Maybe<Scalars['String']>;
  id: Scalars['Int'];
  lastName: Scalars['String'];
  lastName2?: Maybe<Scalars['String']>;
};

export type CatalogFormMultiDistrib = {
  __typename?: 'CatalogFormMultiDistrib';
  date: Scalars['DateTime'];
  day: Scalars['String'];
  defaultOrderEndDate?: Maybe<Scalars['DateTime']>;
  defaultOrderStartDate?: Maybe<Scalars['DateTime']>;
  id: Scalars['Int'];
  isParticipating: Scalars['Boolean'];
  orderEndDate?: Maybe<Scalars['DateTime']>;
  orderStartDate?: Maybe<Scalars['DateTime']>;
};

export enum CatalogHiddenReason {
  ENDED = 'ENDED',
  NOT_STARTED = 'NOT_STARTED',
  NO_UPCOMING_DISTRIBUTION = 'NO_UPCOMING_DISTRIBUTION',
  ONLINE_ORDERS_DISABLED = 'ONLINE_ORDERS_DISABLED',
  ORDERS_CLOSED = 'ORDERS_CLOSED',
  ORDERS_NOT_OPEN_YET = 'ORDERS_NOT_OPEN_YET'
}

export type CatalogHomeVisibility = {
  __typename?: 'CatalogHomeVisibility';
  endDate: Scalars['DateTime'];
  hiddenReasons: Array<CatalogHiddenReason>;
  nextOrdersOpening?: Maybe<Scalars['DateTime']>;
  startDate: Scalars['DateTime'];
  visible: Scalars['Boolean'];
};

export type CatalogStats = {
  __typename?: 'CatalogStats';
  catalogId: Scalars['Int'];
  catalogName: Scalars['String'];
  distributedTotal: Scalars['Float'];
  distributions: Array<CatalogStatsDistribution>;
  isClassic: Scalars['Boolean'];
  membersCount: Scalars['Int'];
  ordersTotal: Scalars['Float'];
  products: Array<CatalogStatsProduct>;
  subscriptionsCount: Scalars['Int'];
};

export type CatalogStatsDistribution = {
  __typename?: 'CatalogStatsDistribution';
  absencesCount: Scalars['Int'];
  distributionId: Scalars['Int'];
  isPast: Scalars['Boolean'];
  ordersCount: Scalars['Int'];
  ordersTotal: Scalars['Float'];
  start: Scalars['DateTime'];
};

export type CatalogStatsProduct = {
  __typename?: 'CatalogStatsProduct';
  active: Scalars['Boolean'];
  distributedQuantity: Scalars['Float'];
  distributionsCount: Scalars['Int'];
  isMeasured: Scalars['Boolean'];
  name: Scalars['String'];
  ordersTotal: Scalars['Float'];
  productId: Scalars['Int'];
  qt?: Maybe<Scalars['Float']>;
  quantity: Scalars['Float'];
  ref?: Maybe<Scalars['String']>;
  subscriptionsCount: Scalars['Int'];
  unitType?: Maybe<Scalars['Int']>;
};

export type CatalogSummary = {
  __typename?: 'CatalogSummary';
  absences?: Maybe<CatalogSummaryAbsences>;
  activeProductsCount: Scalars['Int'];
  alternatingSubscriptionsCount: Scalars['Int'];
  catalogId: Scalars['Int'];
  catalogMinOrdersTotal: Scalars['Float'];
  contact?: Maybe<CatalogSummaryContact>;
  contactMemberId?: Maybe<Scalars['Int']>;
  distribMinOrdersTotal: Scalars['Float'];
  distributionsCount: Scalars['Int'];
  endDate: Scalars['String'];
  isClassic: Scalars['Boolean'];
  isEnded: Scalars['Boolean'];
  nextDistribution?: Maybe<CatalogSummaryDistribution>;
  pastDistributionsCount: Scalars['Int'];
  payments: CatalogSummaryPayments;
  startDate: Scalars['String'];
  subscriptionsCount: Scalars['Int'];
  vacancies: Array<CatalogSummaryVacancy>;
  vendor: CatalogSummaryContact;
  vendorPageId?: Maybe<Scalars['Int']>;
};

export type CatalogSummaryAbsences = {
  __typename?: 'CatalogSummaryAbsences';
  endDate: Scalars['String'];
  maxCount: Scalars['Int'];
  startDate: Scalars['String'];
};

export type CatalogSummaryContact = {
  __typename?: 'CatalogSummaryContact';
  email?: Maybe<Scalars['String']>;
  name: Scalars['String'];
  phone?: Maybe<Scalars['String']>;
};

export type CatalogSummaryDistribution = {
  __typename?: 'CatalogSummaryDistribution';
  absencesCount: Scalars['Int'];
  distributionId: Scalars['Int'];
  end: Scalars['DateTime'];
  orderEnd?: Maybe<Scalars['DateTime']>;
  ordersCount: Scalars['Int'];
  ordersTotal: Scalars['Float'];
  placeName: Scalars['String'];
  start: Scalars['DateTime'];
};

export type CatalogSummaryPayments = {
  __typename?: 'CatalogSummaryPayments';
  areClosed: Scalars['Boolean'];
  debtorsCount: Scalars['Int'];
  dueTotal: Scalars['Float'];
  isOverdue: Scalars['Boolean'];
  ordersTotal: Scalars['Float'];
  overpaidTotal: Scalars['Float'];
  paymentsTotal: Scalars['Float'];
};

export type CatalogSummaryVacancy = {
  __typename?: 'CatalogSummaryVacancy';
  multiDistribId: Scalars['Int'];
  roleNames: Array<Scalars['String']>;
  start: Scalars['DateTime'];
};

export enum CatalogType {
  TYPE_CONSTORDERS = 'TYPE_CONSTORDERS',
  TYPE_VARORDER = 'TYPE_VARORDER'
}

export type Contact = {
  __typename?: 'Contact';
  email?: Maybe<Scalars['String']>;
  firstName: Scalars['String'];
  id: Scalars['Int'];
  lastName: Scalars['String'];
  phone?: Maybe<Scalars['String']>;
};

export type ControlKeyUser = {
  __typename?: 'ControlKeyUser';
  email: Scalars['String'];
  email2?: Maybe<Scalars['String']>;
  firstName: Scalars['String'];
  firstName2?: Maybe<Scalars['String']>;
  id: Scalars['Int'];
  lastName: Scalars['String'];
  lastName2?: Maybe<Scalars['String']>;
  notifications: UserNotifications;
};

export type CreateCatalogInput = {
  catalogMinOrdersTotal?: InputMaybe<Scalars['Float']>;
  contactId: Scalars['Int'];
  contractPdfEnabled: Scalars['Boolean'];
  description?: InputMaybe<Scalars['String']>;
  displayPricesOnGroupPage: Scalars['Boolean'];
  distribMinOrdersTotal?: InputMaybe<Scalars['Float']>;
  distributorNum: Scalars['Int'];
  endDate: Scalars['String'];
  firstDistribId?: InputMaybe<Scalars['Int']>;
  name: Scalars['String'];
  notifyContactOnOrderEnd: Scalars['Boolean'];
  notifyVendorOnOrderEnd: Scalars['Boolean'];
  orderEndHoursBeforeDistrib?: InputMaybe<Scalars['Int']>;
  orderStartDaysBeforeDistrib?: InputMaybe<Scalars['Int']>;
  paymentsClosed?: InputMaybe<Scalars['Boolean']>;
  startDate: Scalars['String'];
  stockManagement: Scalars['Boolean'];
  type: CatalogType;
  usersCanOrder: Scalars['Boolean'];
  vendorId: Scalars['Int'];
};

export type CreateGroupInput = {
  name: Scalars['String'];
  place: PlaceInput;
};

export type CreateGroupResult = {
  __typename?: 'CreateGroupResult';
  groupId: Scalars['Int'];
  location: PlaceLocation;
};

export type CreateMembershipInput = {
  date: Scalars['DateTime'];
  distributionId?: InputMaybe<Scalars['Int']>;
  groupId: Scalars['Int'];
  membershipFee?: InputMaybe<Scalars['Float']>;
  paymentType?: InputMaybe<PaymentTypeId>;
  userId: Scalars['Int'];
  year?: InputMaybe<Scalars['Int']>;
};

export type CreateMembershipsInput = {
  date: Scalars['DateTime'];
  distributionId?: InputMaybe<Scalars['Int']>;
  groupId: Scalars['Int'];
  membershipFee?: InputMaybe<Scalars['Float']>;
  paymentType?: InputMaybe<PaymentTypeId>;
  userIds: Array<Scalars['Int']>;
  year?: InputMaybe<Scalars['Int']>;
};

export type CreateMembershipsResponse = {
  __typename?: 'CreateMembershipsResponse';
  errors: Array<CreateMembershipsResponseError>;
  success: Array<Membership>;
};

export type CreateMembershipsResponseError = {
  __typename?: 'CreateMembershipsResponseError';
  message: Scalars['String'];
  userId: Scalars['Int'];
};

export type CreateMessageInput = {
  attachments?: InputMaybe<Array<AttachmentFileInput>>;
  group: MailGroupInput;
  htmlBody: Scalars['String'];
  list: MailListInput;
  recipients: Array<MailUserInput>;
  senderEmail: Scalars['String'];
  senderName: Scalars['String'];
  slateContent: Scalars['String'];
  title: Scalars['String'];
};

export type CreateVendorInput = {
  address1?: InputMaybe<Scalars['String']>;
  address2?: InputMaybe<Scalars['String']>;
  city: Scalars['String'];
  companyNumber: Scalars['String'];
  country: Scalars['String'];
  desc?: InputMaybe<Scalars['String']>;
  email: Scalars['String'];
  lat?: InputMaybe<Scalars['Float']>;
  linkText?: InputMaybe<Scalars['String']>;
  linkUrl?: InputMaybe<Scalars['String']>;
  lng?: InputMaybe<Scalars['Float']>;
  longDesc?: InputMaybe<Scalars['String']>;
  name: Scalars['String'];
  peopleName?: InputMaybe<Scalars['String']>;
  phone?: InputMaybe<Scalars['String']>;
  production2?: InputMaybe<Scalars['Int']>;
  production3?: InputMaybe<Scalars['Int']>;
  profession: Scalars['Int'];
  showEmail: Scalars['Boolean'];
  showPhone: Scalars['Boolean'];
  zipCode: Scalars['String'];
};

export type CreateVendorResult = {
  __typename?: 'CreateVendorResult';
  addressProblem?: Maybe<VendorAddressProblem>;
  duplicate?: Maybe<VendorDuplicate>;
  vendorId?: Maybe<Scalars['Int']>;
};

export type CsaSubscriptionType = {
  __typename?: 'CsaSubscriptionType';
  absentDistribIds?: Maybe<Scalars['String']>;
  balance: Scalars['Float'];
  catalog: Catalog;
  catalogId: Scalars['Int'];
  endDate: Scalars['DateTime'];
  id: Scalars['Int'];
  startDate: Scalars['DateTime'];
  user: User;
  user2?: Maybe<User>;
  userId: Scalars['Int'];
  userId2?: Maybe<Scalars['Int']>;
};

export type Distribution = {
  __typename?: 'Distribution';
  catalog: Catalog;
  catalogId: Scalars['Int'];
  date: Scalars['DateTime'];
  end: Scalars['DateTime'];
  id: Scalars['Int'];
  multiDistrib: MultiDistrib;
  orderEndDate: Scalars['DateTime'];
  orderStartDate: Scalars['DateTime'];
  place: Place;
  placeId: Scalars['Int'];
  userOrders: Array<UserOrder>;
};

export type DistributionCycle = {
  __typename?: 'DistributionCycle';
  closingHour: Scalars['DateTime'];
  cycleType: DistributionCycleType;
  daysBeforeOrderEnd: Scalars['Int'];
  daysBeforeOrderStart: Scalars['Int'];
  endDate: Scalars['DateTime'];
  endHour: Scalars['DateTime'];
  groupId: Scalars['Int'];
  id: Scalars['Int'];
  openingHour: Scalars['DateTime'];
  placeId: Scalars['Int'];
  startDate: Scalars['DateTime'];
  startHour: Scalars['DateTime'];
};

export enum DistributionCycleType {
  BiWeekly = 'BiWeekly',
  Monthly = 'Monthly',
  TriWeekly = 'TriWeekly',
  Weekly = 'Weekly'
}

export type EmbeddedImageAttachment = {
  __typename?: 'EmbeddedImageAttachment';
  cid: Scalars['String'];
  content: Scalars['String'];
  contentType?: Maybe<Scalars['String']>;
  filename?: Maybe<Scalars['String']>;
};

export type EndedContracts = {
  __typename?: 'EndedContracts';
  contracts: Array<MyContract>;
  pageSize: Scalars['Int'];
  total: Scalars['Int'];
};

export type EntityFile = {
  __typename?: 'EntityFile';
  documentType: Scalars['String'];
  entityId: Scalars['Int'];
  entityType: Scalars['String'];
  fileId: Scalars['Int'];
  id: Scalars['Int'];
  name?: Maybe<Scalars['String']>;
  url: Scalars['String'];
  visibility: Scalars['String'];
};

export type ExistingAccount = {
  __typename?: 'ExistingAccount';
  email: Scalars['String'];
  email2?: Maybe<Scalars['String']>;
  firstName: Scalars['String'];
  id: Scalars['Int'];
  lastName: Scalars['String'];
};

export type ExportedProduct = {
  __typename?: 'ExportedProduct';
  active: Scalars['Boolean'];
  bulk: Scalars['Boolean'];
  desc?: Maybe<Scalars['String']>;
  imagePath?: Maybe<Scalars['String']>;
  name: Scalars['String'];
  organic: Scalars['Boolean'];
  price: Scalars['Float'];
  qt?: Maybe<Scalars['Float']>;
  ref?: Maybe<Scalars['String']>;
  unitType?: Maybe<Scalars['Int']>;
  variablePrice: Scalars['Boolean'];
  vat: Scalars['Float'];
};

export type File = {
  __typename?: 'File';
  cDate?: Maybe<Scalars['DateTime']>;
  data: Scalars['String'];
  id: Scalars['Int'];
  name?: Maybe<Scalars['String']>;
};

export type Group = {
  __typename?: 'Group';
  betaFlags: Scalars['Int'];
  currencyCode: Scalars['String'];
  disabled?: Maybe<GroupDisabledReason>;
  extUrl?: Maybe<Scalars['String']>;
  flags: Scalars['Int'];
  hasAddressRequired: Scalars['Boolean'];
  hasMembership: Scalars['Boolean'];
  hasPhoneRequired: Scalars['Boolean'];
  id: Scalars['Int'];
  image?: Maybe<Scalars['String']>;
  membershipFee?: Maybe<Scalars['Float']>;
  multiDistribs: Array<MultiDistrib>;
  name: Scalars['String'];
  txtDistrib?: Maybe<Scalars['String']>;
  user?: Maybe<Contact>;
  userGroup?: Maybe<UserGroup>;
  users?: Maybe<Array<User>>;
};

export enum GroupDisabledReason {
  BLOCKED_BY_ADMIN = 'BLOCKED_BY_ADMIN',
  MOVED = 'MOVED',
  SUSPENDED = 'SUSPENDED'
}

export type GroupPlace = {
  __typename?: 'GroupPlace';
  address1?: Maybe<Scalars['String']>;
  address2?: Maybe<Scalars['String']>;
  city: Scalars['String'];
  country?: Maybe<Scalars['String']>;
  distributionsCount: Scalars['Int'];
  id: Scalars['Int'];
  isDeletable: Scalars['Boolean'];
  lat?: Maybe<Scalars['Float']>;
  lng?: Maybe<Scalars['Float']>;
  name: Scalars['String'];
  upcomingDistributionsCount: Scalars['Int'];
  zipCode: Scalars['String'];
};

export type GroupPreview = {
  __typename?: 'GroupPreview';
  betaFlags: Scalars['Int'];
  currencyCode: Scalars['String'];
  disabled?: Maybe<GroupDisabledReason>;
  extUrl?: Maybe<Scalars['String']>;
  flags: Scalars['Int'];
  hasAddressRequired: Scalars['Boolean'];
  hasPhoneRequired: Scalars['Boolean'];
  id: Scalars['Int'];
  name: Scalars['String'];
};

export type GroupPreviewCatalogs = {
  __typename?: 'GroupPreviewCatalogs';
  flags: Scalars['Int'];
  id: Scalars['Int'];
  mainPlace: Place;
  name: Scalars['String'];
  places: Array<Place>;
  users: Array<User>;
  volunteerRoles: Array<VolunteerRole>;
};

export type GroupPreviewMap = {
  __typename?: 'GroupPreviewMap';
  id: Scalars['Int'];
  image?: Maybe<Scalars['String']>;
  name: Scalars['String'];
  place: Place;
  placeId: Scalars['Int'];
};

export type GroupPreviewMembers = {
  __typename?: 'GroupPreviewMembers';
  hasMembership: Scalars['Boolean'];
  id: Scalars['Int'];
  membershipFee?: Maybe<Scalars['Float']>;
  name: Scalars['String'];
};

export type InvitedUser = {
  __typename?: 'InvitedUser';
  address1?: Maybe<Scalars['String']>;
  address2?: Maybe<Scalars['String']>;
  city?: Maybe<Scalars['String']>;
  email: Scalars['String'];
  email2?: Maybe<Scalars['String']>;
  firstName: Scalars['String'];
  firstName2?: Maybe<Scalars['String']>;
  lastName: Scalars['String'];
  lastName2?: Maybe<Scalars['String']>;
  phone?: Maybe<Scalars['String']>;
  phone2?: Maybe<Scalars['String']>;
  zipCode?: Maybe<Scalars['String']>;
};

export type LocatedAddress = {
  __typename?: 'LocatedAddress';
  lat?: Maybe<Scalars['Float']>;
  lng?: Maybe<Scalars['Float']>;
  location: PlaceLocation;
};

export type LoginInput = {
  email: Scalars['String'];
  password: Scalars['String'];
  sid: Scalars['String'];
};

export type MailAlreadyInUseError = {
  __typename?: 'MailAlreadyInUseError';
  type: UserErrorType;
};

export type MailGroupInput = {
  id: Scalars['Int'];
  name: Scalars['String'];
};

export type MailListInput = {
  name?: InputMaybe<Scalars['String']>;
  type: Scalars['String'];
};

export type MailUserInput = {
  email: Scalars['String'];
  firstName?: InputMaybe<Scalars['String']>;
  id?: InputMaybe<Scalars['Int']>;
  lastName?: InputMaybe<Scalars['String']>;
};

export type MassPaymentInput = {
  amount: Scalars['Float'];
  label: Scalars['String'];
  subscriptionId: Scalars['Int'];
  type: PaymentTypeId;
  userId: Scalars['Int'];
};

export type MassPaymentsForm = {
  __typename?: 'MassPaymentsForm';
  catalogId: Scalars['Int'];
  paymentTypes: Array<PaymentTypeId>;
  subscriptions: Array<MassPaymentsSubscription>;
};

export type MassPaymentsInput = {
  payments: Array<MassPaymentInput>;
};

export type MassPaymentsMember = {
  __typename?: 'MassPaymentsMember';
  firstName: Scalars['String'];
  lastName: Scalars['String'];
};

export type MassPaymentsSubscription = {
  __typename?: 'MassPaymentsSubscription';
  balance: Scalars['Float'];
  endDate: Scalars['String'];
  isSplit: Scalars['Boolean'];
  startDate: Scalars['String'];
  subscriptionId: Scalars['Int'];
  user: MassPaymentsMember;
  user2?: Maybe<MassPaymentsMember>;
  userId: Scalars['Int'];
};

export type MemberBalance = {
  __typename?: 'MemberBalance';
  balance: Scalars['Float'];
  firstName: Scalars['String'];
  lastName: Scalars['String'];
  userId: Scalars['Int'];
};

export type Membership = {
  __typename?: 'Membership';
  amount: Scalars['Float'];
  date: Scalars['DateTime'];
  distributionId?: Maybe<Scalars['Int']>;
  group?: Maybe<Group>;
  groupId: Scalars['Int'];
  id: Scalars['String'];
  name: Scalars['String'];
  operation?: Maybe<Operation>;
  operationId?: Maybe<Scalars['Int']>;
  user?: Maybe<User>;
  userId: Scalars['Int'];
  year: Scalars['Int'];
};

export type MembershipAvailableYears = {
  __typename?: 'MembershipAvailableYears';
  id: Scalars['Int'];
  name: Scalars['String'];
};

export type MembershipFormData = {
  __typename?: 'MembershipFormData';
  availableYears: Array<MembershipAvailableYears>;
  distributions: Array<MultiDistrib>;
  membershipFee?: Maybe<Scalars['Float']>;
};

export type MembershipOperationTypeData = {
  __typename?: 'MembershipOperationTypeData';
  year: Scalars['Int'];
};

export type Message = {
  __typename?: 'Message';
  amapId?: Maybe<Scalars['Int']>;
  attachments?: Maybe<Array<AttachmentUnion>>;
  body: Scalars['String'];
  date: Scalars['DateTime'];
  group?: Maybe<Group>;
  id: Scalars['Int'];
  recipientListId?: Maybe<Scalars['String']>;
  recipients: Array<Scalars['String']>;
  sender: User;
  senderId: Scalars['Int'];
  slateContent: Scalars['String'];
  title: Scalars['String'];
};

export type MoveBackToWaitingListError = {
  __typename?: 'MoveBackToWaitingListError';
  message: Scalars['String'];
  userId: Scalars['Int'];
};

export type MoveBackToWaitingListResponse = {
  __typename?: 'MoveBackToWaitingListResponse';
  errors: Array<MoveBackToWaitingListError>;
  success: Array<WaitingList>;
};

export type MultiDistrib = {
  __typename?: 'MultiDistrib';
  distribEndDate: Scalars['DateTime'];
  distribStartDate: Scalars['DateTime'];
  distributionCycleId?: Maybe<Scalars['Int']>;
  groupId: Scalars['Int'];
  id: Scalars['Int'];
  orderEndDate: Scalars['DateTime'];
  orderStartDate: Scalars['DateTime'];
  placeId: Scalars['Int'];
  volunteerRoles: Array<VolunteerRole>;
  volunteers: Array<Volunteer>;
};

export type Mutation = {
  __typename?: 'Mutation';
  approveRequest: UserGroup;
  cancelRequest: WaitingList;
  claimVendor: Scalars['Int'];
  consolidateVendors: Scalars['Boolean'];
  createCatalog: Scalars['Int'];
  createDocument: EntityFile;
  createGroup: CreateGroupResult;
  createMembership: Membership;
  createMemberships: CreateMembershipsResponse;
  createMessage: Message;
  createPlace: SavePlaceResult;
  createVendor: CreateVendorResult;
  createVendorImage: VendorImage;
  deleteAccount: Scalars['Int'];
  deleteDocument: Scalars['Int'];
  deleteMembership: Scalars['String'];
  deleteOperation?: Maybe<Scalars['Int']>;
  deletePlace: Scalars['Int'];
  importAndCreateMembers: SendInvitesToNewMembersResponse;
  importCatalogProducts: ProductImportResult;
  login: User;
  loginAs: User;
  logout?: Maybe<Scalars['Int']>;
  moveBackToWaitingList: MoveBackToWaitingListResponse;
  quitGroup: UserGroup;
  quitGroupByControlKey: UserGroup;
  /** @deprecated Failed logins are counted by the server */
  recordBadLogin: Scalars['Int'];
  recordMassPayments: Scalars['Int'];
  register: User;
  removeUsersFromGroup: RemoveUsersFromGroupResponse;
  requestVendorClaim: Scalars['Boolean'];
  sendInvitesToNewMembers: SendInvitesToNewMembersResponse;
  setGroupImage: Group;
  setProductImage: Product;
  setVendorImage: Vendor;
  updateCatalog: UpdateCatalogResult;
  updateCatalogDistributions: CatalogDistributions;
  updatePlace: SavePlaceResult;
  updateUser: UpdateUserResult;
  updateUserNotifications: User;
  updateUserNotificationsByControlKey: ControlKeyUser;
  updateVendor: Vendor;
  validateOperation: Operation;
};


export type MutationApproveRequestArgs = {
  groupId: Scalars['Int'];
  userId: Scalars['Int'];
};


export type MutationCancelRequestArgs = {
  groupId: Scalars['Int'];
  userId: Scalars['Int'];
};


export type MutationClaimVendorArgs = {
  claimKey: Scalars['String'];
  vendorId: Scalars['Int'];
};


export type MutationConsolidateVendorsArgs = {
  vendorId: Scalars['Int'];
};


export type MutationCreateCatalogArgs = {
  groupId: Scalars['Int'];
  input: CreateCatalogInput;
};


export type MutationCreateDocumentArgs = {
  base64EncodedFile: Scalars['String'];
  entityId: Scalars['Int'];
  entityType: Scalars['String'];
  fileName: Scalars['String'];
  name?: InputMaybe<Scalars['String']>;
  visibility: Scalars['String'];
};


export type MutationCreateGroupArgs = {
  input: CreateGroupInput;
};


export type MutationCreateMembershipArgs = {
  input: CreateMembershipInput;
};


export type MutationCreateMembershipsArgs = {
  input: CreateMembershipsInput;
};


export type MutationCreateMessageArgs = {
  input: CreateMessageInput;
};


export type MutationCreatePlaceArgs = {
  groupId: Scalars['Int'];
  input: PlaceInput;
};


export type MutationCreateVendorArgs = {
  groupId: Scalars['Int'];
  input: CreateVendorInput;
};


export type MutationCreateVendorImageArgs = {
  base64EncodedImage: Scalars['String'];
  fileName: Scalars['String'];
  maxWidth: Scalars['Int'];
  mimeType: Scalars['String'];
  vendorId: Scalars['Int'];
};


export type MutationDeleteAccountArgs = {
  password: Scalars['String'];
  userId: Scalars['Int'];
};


export type MutationDeleteDocumentArgs = {
  id: Scalars['Int'];
};


export type MutationDeleteMembershipArgs = {
  groupId: Scalars['Int'];
  userId: Scalars['Int'];
  year: Scalars['Int'];
};


export type MutationDeleteOperationArgs = {
  id: Scalars['Int'];
};


export type MutationDeletePlaceArgs = {
  id: Scalars['Int'];
  moveToPlaceId?: InputMaybe<Scalars['Int']>;
};


export type MutationImportAndCreateMembersArgs = {
  groupId: Scalars['Int'];
  withAccounts: Array<Scalars['String']>;
  withoutAccounts: Array<SendInvitesToNewMembersInput>;
};


export type MutationImportCatalogProductsArgs = {
  catalogId: Scalars['Int'];
  products: Array<ProductImportInput>;
};


export type MutationLoginArgs = {
  input: LoginInput;
};


export type MutationLoginAsArgs = {
  groupId?: InputMaybe<Scalars['Int']>;
  userId: Scalars['Int'];
};


export type MutationMoveBackToWaitingListArgs = {
  groupId: Scalars['Int'];
  message: Scalars['String'];
  userIds: Array<Scalars['Int']>;
};


export type MutationQuitGroupArgs = {
  groupId: Scalars['Int'];
};


export type MutationQuitGroupByControlKeyArgs = {
  controlKey: Scalars['String'];
  groupId: Scalars['Int'];
  userId: Scalars['Int'];
};


export type MutationRecordMassPaymentsArgs = {
  catalogId: Scalars['Int'];
  input: MassPaymentsInput;
};


export type MutationRegisterArgs = {
  input: RegisterInput;
};


export type MutationRemoveUsersFromGroupArgs = {
  groupId: Scalars['Int'];
  userIds: Array<Scalars['Int']>;
};


export type MutationRequestVendorClaimArgs = {
  vendorId: Scalars['Int'];
};


export type MutationSendInvitesToNewMembersArgs = {
  groupId: Scalars['Int'];
  withAccounts: Array<Scalars['String']>;
  withoutAccounts: Array<SendInvitesToNewMembersInput>;
};


export type MutationSetGroupImageArgs = {
  base64EncodedImage: Scalars['String'];
  fileName: Scalars['String'];
  groupId: Scalars['Int'];
  maxWidth: Scalars['Int'];
  mimeType: Scalars['String'];
};


export type MutationSetProductImageArgs = {
  base64EncodedImage: Scalars['String'];
  fileName: Scalars['String'];
  maxWidth: Scalars['Int'];
  mimeType: Scalars['String'];
  productId: Scalars['Int'];
};


export type MutationSetVendorImageArgs = {
  base64EncodedImage: Scalars['String'];
  fileName: Scalars['String'];
  maxWidth: Scalars['Int'];
  mimeType: Scalars['String'];
  vendorId: Scalars['Int'];
};


export type MutationUpdateCatalogArgs = {
  catalogId: Scalars['Int'];
  input: UpdateCatalogInput;
};


export type MutationUpdateCatalogDistributionsArgs = {
  addedMultiDistribIds: Array<Scalars['Int']>;
  catalogId: Scalars['Int'];
  removedMultiDistribIds: Array<Scalars['Int']>;
};


export type MutationUpdatePlaceArgs = {
  id: Scalars['Int'];
  input: PlaceInput;
};


export type MutationUpdateUserArgs = {
  input: UpdateUserInput;
};


export type MutationUpdateUserNotificationsArgs = {
  input: UpdateUserNotificationsInput;
};


export type MutationUpdateUserNotificationsByControlKeyArgs = {
  controlKey: Scalars['String'];
  input: UpdateUserNotificationsInput;
};


export type MutationUpdateVendorArgs = {
  address1?: InputMaybe<Scalars['String']>;
  address2?: InputMaybe<Scalars['String']>;
  city: Scalars['String'];
  companyNumber: Scalars['String'];
  country?: InputMaybe<Scalars['String']>;
  desc?: InputMaybe<Scalars['String']>;
  email: Scalars['String'];
  lat?: InputMaybe<Scalars['Float']>;
  linkText?: InputMaybe<Scalars['String']>;
  linkUrl?: InputMaybe<Scalars['String']>;
  lng?: InputMaybe<Scalars['Float']>;
  longDesc?: InputMaybe<Scalars['String']>;
  name: Scalars['String'];
  peopleName?: InputMaybe<Scalars['String']>;
  phone?: InputMaybe<Scalars['String']>;
  production2?: InputMaybe<Scalars['Int']>;
  production3?: InputMaybe<Scalars['Int']>;
  profession?: InputMaybe<Scalars['Int']>;
  showEmail?: Scalars['Boolean'];
  showPhone?: Scalars['Boolean'];
  vendorId: Scalars['Int'];
  zipCode: Scalars['String'];
};


export type MutationValidateOperationArgs = {
  id: Scalars['Int'];
  type?: InputMaybe<PaymentTypeId>;
};

export type MyContract = {
  __typename?: 'MyContract';
  balance: Scalars['Float'];
  canManagePayments: Scalars['Boolean'];
  canMoveAbsences: Scalars['Boolean'];
  catalogId: Scalars['Int'];
  catalogName: Scalars['String'];
  contractPdfEnabled: Scalars['Boolean'];
  endDate: Scalars['String'];
  id: Scalars['Int'];
  isConstantOrders: Scalars['Boolean'];
  isHolder: Scalars['Boolean'];
  isSplit: Scalars['Boolean'];
  paymentsClosed: Scalars['Boolean'];
  startDate: Scalars['String'];
  user: MassPaymentsMember;
  user2?: Maybe<MassPaymentsMember>;
  vendorImage?: Maybe<Scalars['String']>;
  vendorName: Scalars['String'];
};

export type MyContracts = {
  __typename?: 'MyContracts';
  balance: Scalars['Float'];
  contracts: Array<MyContract>;
  membership?: Maybe<MyContractsMembership>;
  rights: Array<MyContractsRight>;
  userId: Scalars['Int'];
};

export type MyContractsMembership = {
  __typename?: 'MyContractsMembership';
  isValid: Scalars['Boolean'];
  periodName: Scalars['String'];
};

export type MyContractsRight = {
  __typename?: 'MyContractsRight';
  catalogId?: Maybe<Scalars['Int']>;
  catalogName?: Maybe<Scalars['String']>;
  right: Scalars['String'];
};

export type Operation = {
  __typename?: 'Operation';
  amount: Scalars['Float'];
  data?: Maybe<OperationDataUnion>;
  date: Scalars['DateTime'];
  id: Scalars['Int'];
  name: Scalars['String'];
  pending: Scalars['Boolean'];
  relatedPayments: Array<Operation>;
  relationId?: Maybe<Scalars['Int']>;
  type: OperationType;
};

export type OperationDataUnion = MembershipOperationTypeData | OrderOperationTypeData | PaymentOperationTypeData | SubscriptionTotalOperationTypeData;

export enum OperationType {
  Membership = 'Membership',
  Order = 'Order',
  Payment = 'Payment',
  SubscriptionTotal = 'SubscriptionTotal'
}

export type OrderOperationTypeData = {
  __typename?: 'OrderOperationTypeData';
  basketId: Scalars['Int'];
};

export type OtherAttachment = {
  __typename?: 'OtherAttachment';
  content: Scalars['String'];
  contentType?: Maybe<Scalars['String']>;
  encoding?: Maybe<Scalars['String']>;
  fileName: Scalars['String'];
};

export type PaymentOperationTypeData = {
  __typename?: 'PaymentOperationTypeData';
  remoteOpId?: Maybe<Scalars['String']>;
  type: PaymentTypeId;
};

export enum PaymentTypeId {
  cardTerminal = 'cardTerminal',
  cash = 'cash',
  check = 'check',
  moneypot = 'moneypot',
  onthespot = 'onthespot',
  transfer = 'transfer'
}

export type Place = {
  __typename?: 'Place';
  address1?: Maybe<Scalars['String']>;
  address2?: Maybe<Scalars['String']>;
  city: Scalars['String'];
  country?: Maybe<Scalars['String']>;
  group: Group;
  id: Scalars['Int'];
  lat?: Maybe<Scalars['Float']>;
  lng?: Maybe<Scalars['Float']>;
  name: Scalars['String'];
  zipCode: Scalars['String'];
};

export type PlaceAddressInput = {
  address1?: InputMaybe<Scalars['String']>;
  address2?: InputMaybe<Scalars['String']>;
  city: Scalars['String'];
  country: Scalars['String'];
  zipCode: Scalars['String'];
};

export type PlaceInput = {
  address1?: InputMaybe<Scalars['String']>;
  address2?: InputMaybe<Scalars['String']>;
  city: Scalars['String'];
  country: Scalars['String'];
  lat?: InputMaybe<Scalars['Float']>;
  lng?: InputMaybe<Scalars['Float']>;
  name: Scalars['String'];
  zipCode: Scalars['String'];
};

export enum PlaceLocation {
  APPROXIMATE = 'APPROXIMATE',
  FOUND = 'FOUND',
  KEPT = 'KEPT',
  NOT_FOUND = 'NOT_FOUND',
  UNAVAILABLE = 'UNAVAILABLE'
}

export type Product = {
  __typename?: 'Product';
  active: Scalars['Boolean'];
  bulk: Scalars['Boolean'];
  catalogId: Scalars['Int'];
  catalogName: Scalars['String'];
  currency: Scalars['String'];
  desc?: Maybe<Scalars['String']>;
  id: Scalars['Int'];
  image: Scalars['String'];
  imageId?: Maybe<Scalars['Int']>;
  multiWeight: Scalars['Boolean'];
  name: Scalars['String'];
  organic: Scalars['Boolean'];
  price: Scalars['Float'];
  qt: Scalars['Float'];
  ref?: Maybe<Scalars['String']>;
  stock?: Maybe<Scalars['Float']>;
  stockTracking: StockTracking;
  stockTrackingPerDistrib: StockTrackingPerDistribution;
  unitType: Scalars['Int'];
  variablePrice: Scalars['Boolean'];
  vat: Scalars['Float'];
  vendorId: Scalars['Int'];
  vendorName: Scalars['String'];
  wholesale: Scalars['Boolean'];
};

export type ProductImportInput = {
  active: Scalars['Boolean'];
  bulk: Scalars['Boolean'];
  desc?: InputMaybe<Scalars['String']>;
  imageUrl?: InputMaybe<Scalars['String']>;
  name: Scalars['String'];
  organic: Scalars['Boolean'];
  price: Scalars['Float'];
  qt?: InputMaybe<Scalars['Float']>;
  ref?: InputMaybe<Scalars['String']>;
  unitType: Scalars['Int'];
  variablePrice: Scalars['Boolean'];
  vat: Scalars['Float'];
};

export type ProductImportResult = {
  __typename?: 'ProductImportResult';
  importedCount: Scalars['Int'];
  warnings: Array<ProductImportWarning>;
};

export type ProductImportWarning = {
  __typename?: 'ProductImportWarning';
  code: ProductImportWarningCode;
  index: Scalars['Int'];
};

export enum ProductImportWarningCode {
  IMAGE_NOT_FOUND = 'IMAGE_NOT_FOUND'
}

export type Query = {
  __typename?: 'Query';
  attendanceClassicContract: AttendanceClassicContract;
  attendanceVariableContract: AttendanceVariableContract;
  canManageAllCatalogs: Scalars['Boolean'];
  catalog: Catalog;
  catalogDistributions: CatalogDistributions;
  catalogForm: CatalogForm;
  catalogHomeVisibility: CatalogHomeVisibility;
  catalogProductsForExport: Array<ExportedProduct>;
  catalogStats: CatalogStats;
  catalogSummary: CatalogSummary;
  distributedMultiDistribs: Array<MultiDistrib>;
  distribution: Distribution;
  distributionCycles: Array<DistributionCycle>;
  endedContracts: EndedContracts;
  getActiveCatalogs: Array<Catalog>;
  getActiveVendorsFromGroup: Array<Vendor>;
  getClaimableVendors: Array<Vendor>;
  getContractsUserLists: Array<UserList>;
  getDefaultVendorByUserId: Vendor;
  getDistributionsUserLists: Array<UserList>;
  getEmailRecipientsByUserIds: Array<User>;
  getInvitedUserToRegister?: Maybe<InvitedUser>;
  getLatestMessages: Array<Message>;
  getMembershipFormData: MembershipFormData;
  getMessagesForGroup: Array<Message>;
  getOrderableCatalogsFromMultiDistrib: Array<Catalog>;
  getUserFromControlKey: ControlKeyUser;
  getUserListCount: UserList;
  getUserListInGroupByListType: Array<User>;
  getUserLists: Array<UserList>;
  getUserMemberships: Array<Membership>;
  getUserMessagesForGroup: Array<Message>;
  getUsersFromEmails: Array<ExistingAccount>;
  getVendorProfessions: Array<VendorProfession>;
  getVendorsByUserId: Array<Vendor>;
  getVendorsFromCompanyNumber: Array<Vendor>;
  getWaitingListsOfGroup: Array<WaitingList>;
  group: Group;
  groupPlaces: Array<GroupPlace>;
  groupPreview: GroupPreview;
  groupPreviewCatalogs: GroupPreviewCatalogs;
  groupPreviewMembers: GroupPreviewMembers;
  groupPreviews: Array<GroupPreview>;
  groupsOnMap: Array<GroupPreviewMap>;
  hasVendorsByUserId: Scalars['Boolean'];
  isEmailRegistered: Scalars['Boolean'];
  isGroupAdmin: Scalars['Boolean'];
  locateAddress: LocatedAddress;
  massPaymentsForm: MassPaymentsForm;
  me: User;
  memberBalances: Array<MemberBalance>;
  memberContracts: Array<MyContract>;
  message: Message;
  multiDistribs: Array<MultiDistrib>;
  myContracts: MyContracts;
  myGroups: Array<GroupPreview>;
  newCatalogForm: CatalogForm;
  place: Place;
  searchAddresses: Array<AddressSuggestion>;
  searchVendors: Array<VendorSearchResult>;
  subscriptionContract: SubscriptionContractFile;
  subscriptionPayments: SubscriptionPayments;
  unsettledCatalogs: Array<UnsettledCatalog>;
  user: User;
  userGroup?: Maybe<UserGroup>;
  vendor: Vendor;
  vendorProductsSample: Array<Product>;
};


export type QueryAttendanceClassicContractArgs = {
  catalogId: Scalars['Int'];
  endDate?: InputMaybe<Scalars['DateTime']>;
  startDate?: InputMaybe<Scalars['DateTime']>;
};


export type QueryAttendanceVariableContractArgs = {
  catalogId: Scalars['Int'];
  distributionId: Scalars['Int'];
};


export type QueryCanManageAllCatalogsArgs = {
  groupId: Scalars['Int'];
};


export type QueryCatalogArgs = {
  id: Scalars['Int'];
};


export type QueryCatalogDistributionsArgs = {
  catalogId: Scalars['Int'];
};


export type QueryCatalogFormArgs = {
  catalogId: Scalars['Int'];
};


export type QueryCatalogHomeVisibilityArgs = {
  catalogId: Scalars['Int'];
};


export type QueryCatalogProductsForExportArgs = {
  catalogId: Scalars['Int'];
};


export type QueryCatalogStatsArgs = {
  catalogId: Scalars['Int'];
};


export type QueryCatalogSummaryArgs = {
  catalogId: Scalars['Int'];
};


export type QueryDistributedMultiDistribsArgs = {
  groupId: Scalars['Int'];
};


export type QueryDistributionArgs = {
  id: Scalars['Int'];
};


export type QueryDistributionCyclesArgs = {
  groupId: Scalars['Int'];
};


export type QueryEndedContractsArgs = {
  groupId: Scalars['Int'];
  onlyUnbalanced?: Scalars['Boolean'];
  page: Scalars['Int'];
  userId: Scalars['Int'];
};


export type QueryGetActiveCatalogsArgs = {
  groupId: Scalars['Int'];
};


export type QueryGetActiveVendorsFromGroupArgs = {
  groupId: Scalars['Int'];
};


export type QueryGetContractsUserListsArgs = {
  groupId: Scalars['Int'];
};


export type QueryGetDefaultVendorByUserIdArgs = {
  userId: Scalars['Int'];
};


export type QueryGetDistributionsUserListsArgs = {
  groupId: Scalars['Int'];
};


export type QueryGetEmailRecipientsByUserIdsArgs = {
  ids: Array<Scalars['Int']>;
  inGroup: Scalars['Int'];
};


export type QueryGetInvitedUserToRegisterArgs = {
  email: Scalars['String'];
  groupId: Scalars['Int'];
  invitationKey: Scalars['String'];
};


export type QueryGetMembershipFormDataArgs = {
  groupId: Scalars['Int'];
  userId: Scalars['Int'];
};


export type QueryGetMessagesForGroupArgs = {
  groupId: Scalars['Int'];
};


export type QueryGetOrderableCatalogsFromMultiDistribArgs = {
  multiDistribId: Scalars['Int'];
};


export type QueryGetUserFromControlKeyArgs = {
  controlKey: Scalars['String'];
  groupId?: InputMaybe<Scalars['Int']>;
  id: Scalars['Int'];
};


export type QueryGetUserListCountArgs = {
  groupId: Scalars['Int'];
  listType: Scalars['String'];
};


export type QueryGetUserListInGroupByListTypeArgs = {
  data?: InputMaybe<Scalars['String']>;
  groupId: Scalars['Int'];
  listType: Scalars['String'];
};


export type QueryGetUserListsArgs = {
  groupId: Scalars['Int'];
  withCounts?: Scalars['Boolean'];
};


export type QueryGetUserMembershipsArgs = {
  groupId: Scalars['Int'];
  ignoreIfNotAllowed?: Scalars['Boolean'];
  userId: Scalars['Int'];
};


export type QueryGetUserMessagesForGroupArgs = {
  groupId: Scalars['Int'];
};


export type QueryGetUsersFromEmailsArgs = {
  emails: Array<Scalars['String']>;
  groupId: Scalars['Int'];
};


export type QueryGetVendorsByUserIdArgs = {
  userId: Scalars['Int'];
};


export type QueryGetVendorsFromCompanyNumberArgs = {
  companyNumber: Scalars['String'];
};


export type QueryGetWaitingListsOfGroupArgs = {
  groupId: Scalars['Int'];
};


export type QueryGroupArgs = {
  id: Scalars['Int'];
};


export type QueryGroupPlacesArgs = {
  groupId: Scalars['Int'];
};


export type QueryGroupPreviewArgs = {
  id: Scalars['Int'];
};


export type QueryGroupPreviewCatalogsArgs = {
  id: Scalars['Int'];
};


export type QueryGroupPreviewMembersArgs = {
  id: Scalars['Int'];
};


export type QueryHasVendorsByUserIdArgs = {
  userId: Scalars['Int'];
};


export type QueryIsEmailRegisteredArgs = {
  email: Scalars['String'];
};


export type QueryIsGroupAdminArgs = {
  groupId: Scalars['Int'];
};


export type QueryLocateAddressArgs = {
  address: PlaceAddressInput;
};


export type QueryMassPaymentsFormArgs = {
  catalogId: Scalars['Int'];
};


export type QueryMemberBalancesArgs = {
  groupId: Scalars['Int'];
};


export type QueryMemberContractsArgs = {
  groupId: Scalars['Int'];
  userId: Scalars['Int'];
};


export type QueryMessageArgs = {
  id: Scalars['Int'];
};


export type QueryMultiDistribsArgs = {
  fromDate: Scalars['DateTime'];
  groupId: Scalars['Int'];
  nextMultiDistribIfEmpty?: InputMaybe<Scalars['Boolean']>;
  toDate: Scalars['DateTime'];
};


export type QueryMyContractsArgs = {
  groupId: Scalars['Int'];
};


export type QueryNewCatalogFormArgs = {
  groupId: Scalars['Int'];
  type: CatalogType;
  vendorId: Scalars['Int'];
};


export type QueryPlaceArgs = {
  id: Scalars['Int'];
};


export type QuerySearchAddressesArgs = {
  search: Scalars['String'];
};


export type QuerySearchVendorsArgs = {
  groupId: Scalars['Int'];
  profession?: InputMaybe<Scalars['Int']>;
  search?: InputMaybe<Scalars['String']>;
};


export type QuerySubscriptionContractArgs = {
  subscriptionId: Scalars['Int'];
};


export type QuerySubscriptionPaymentsArgs = {
  subscriptionId: Scalars['Int'];
};


export type QueryUnsettledCatalogsArgs = {
  groupId: Scalars['Int'];
};


export type QueryUserArgs = {
  id: Scalars['Int'];
};


export type QueryUserGroupArgs = {
  groupId: Scalars['Int'];
  userId: Scalars['Int'];
};


export type QueryVendorArgs = {
  id: Scalars['Int'];
};


export type QueryVendorProductsSampleArgs = {
  vendorId: Scalars['Int'];
};

export type RegisterInput = {
  address1?: InputMaybe<Scalars['String']>;
  city?: InputMaybe<Scalars['String']>;
  confirmPassword: Scalars['String'];
  email: Scalars['String'];
  email2?: InputMaybe<Scalars['String']>;
  firstName: Scalars['String'];
  firstName2?: InputMaybe<Scalars['String']>;
  invitationKey?: InputMaybe<Scalars['String']>;
  invitedGroupId?: InputMaybe<Scalars['Int']>;
  invitedUserEmail?: InputMaybe<Scalars['String']>;
  lastName: Scalars['String'];
  lastName2?: InputMaybe<Scalars['String']>;
  password: Scalars['String'];
  phone?: InputMaybe<Scalars['String']>;
  phone2?: InputMaybe<Scalars['String']>;
  sid: Scalars['String'];
  tos: Scalars['Boolean'];
  zipCode?: InputMaybe<Scalars['String']>;
};

export type RemoveUsersFromGroupError = {
  __typename?: 'RemoveUsersFromGroupError';
  message: Scalars['String'];
  userId: Scalars['Int'];
};

export type RemoveUsersFromGroupResponse = {
  __typename?: 'RemoveUsersFromGroupResponse';
  errors: Array<RemoveUsersFromGroupError>;
  success: Array<UserGroup>;
};

export type SavePlaceResult = {
  __typename?: 'SavePlaceResult';
  location: PlaceLocation;
  place: GroupPlace;
};

export type SendInvitesToNewMembersInput = {
  address1?: InputMaybe<Scalars['String']>;
  address2?: InputMaybe<Scalars['String']>;
  birthDate?: InputMaybe<Scalars['DateTime']>;
  city?: InputMaybe<Scalars['String']>;
  countryOfResidence?: InputMaybe<Scalars['String']>;
  email: Scalars['String'];
  email2?: InputMaybe<Scalars['String']>;
  firstName: Scalars['String'];
  firstName2?: InputMaybe<Scalars['String']>;
  lastName: Scalars['String'];
  lastName2?: InputMaybe<Scalars['String']>;
  nationality?: InputMaybe<Scalars['String']>;
  phone?: InputMaybe<Scalars['String']>;
  phone2?: InputMaybe<Scalars['String']>;
  zipCode?: InputMaybe<Scalars['String']>;
};

export type SendInvitesToNewMembersResponse = {
  __typename?: 'SendInvitesToNewMembersResponse';
  invitedAccounts: Array<Scalars['Int']>;
  withAccounts: Array<Scalars['Int']>;
  withoutAccounts: Array<Scalars['String']>;
};

export enum StockTracking {
  Disabled = 'Disabled',
  Global = 'Global',
  PerDistribution = 'PerDistribution'
}

export enum StockTrackingPerDistribution {
  AlwaysTheSame = 'AlwaysTheSame',
  FrequencyBased = 'FrequencyBased',
  PerPeriod = 'PerPeriod'
}

export type SubscriptionContractFile = {
  __typename?: 'SubscriptionContractFile';
  contentBase64: Scalars['String'];
  fileName: Scalars['String'];
};

export type SubscriptionPayment = {
  __typename?: 'SubscriptionPayment';
  amount: Scalars['Float'];
  date: Scalars['String'];
  id: Scalars['Int'];
  label: Scalars['String'];
  type?: Maybe<Scalars['String']>;
};

export type SubscriptionPayments = {
  __typename?: 'SubscriptionPayments';
  catalogId: Scalars['Int'];
  catalogName: Scalars['String'];
  isSplit: Scalars['Boolean'];
  shares: Array<SubscriptionPaymentsShare>;
  subscriptionId: Scalars['Int'];
  vendorName: Scalars['String'];
};

export type SubscriptionPaymentsShare = {
  __typename?: 'SubscriptionPaymentsShare';
  balance: Scalars['Float'];
  canTransferBalance: Scalars['Boolean'];
  ordersTotal: Scalars['Float'];
  payments: Array<SubscriptionPayment>;
  user: MassPaymentsMember;
  userId: Scalars['Int'];
};

export type SubscriptionTotalOperationTypeData = {
  __typename?: 'SubscriptionTotalOperationTypeData';
  subscriptionId: Scalars['Int'];
};

export type UnsettledCatalog = {
  __typename?: 'UnsettledCatalog';
  balance: Scalars['Float'];
  endDate: Scalars['String'];
  id: Scalars['Int'];
  name: Scalars['String'];
  startDate: Scalars['String'];
  subscriptions: Array<UnsettledCatalogSubscription>;
  vendorName: Scalars['String'];
};

export type UnsettledCatalogSubscription = {
  __typename?: 'UnsettledCatalogSubscription';
  balance: Scalars['Float'];
  subscriptionId: Scalars['Int'];
  user: MassPaymentsMember;
  user2?: Maybe<MassPaymentsMember>;
  userId: Scalars['Int'];
};

export type UpdateCatalogInput = {
  catalogMinOrdersTotal?: InputMaybe<Scalars['Float']>;
  contactId: Scalars['Int'];
  contractPdfEnabled: Scalars['Boolean'];
  description?: InputMaybe<Scalars['String']>;
  displayPricesOnGroupPage: Scalars['Boolean'];
  distribMinOrdersTotal?: InputMaybe<Scalars['Float']>;
  endDate: Scalars['String'];
  firstDistribId?: InputMaybe<Scalars['Int']>;
  name: Scalars['String'];
  notifyContactOnOrderEnd: Scalars['Boolean'];
  notifyVendorOnOrderEnd: Scalars['Boolean'];
  orderEndHoursBeforeDistrib?: InputMaybe<Scalars['Int']>;
  orderStartDaysBeforeDistrib?: InputMaybe<Scalars['Int']>;
  paymentsClosed?: InputMaybe<Scalars['Boolean']>;
  startDate: Scalars['String'];
  stockManagement: Scalars['Boolean'];
  usersCanOrder: Scalars['Boolean'];
};

export enum UpdateCatalogNotice {
  DEFAULT_ORDER_END_APPLIED = 'DEFAULT_ORDER_END_APPLIED',
  DISTRIBUTIONS_ORDER_END_UPDATED = 'DISTRIBUTIONS_ORDER_END_UPDATED',
  DISTRIBUTIONS_ORDER_START_UPDATED = 'DISTRIBUTIONS_ORDER_START_UPDATED',
  MISSING_PRODUCT_STOCK = 'MISSING_PRODUCT_STOCK'
}

export type UpdateCatalogResult = {
  __typename?: 'UpdateCatalogResult';
  catalog: CatalogForm;
  notices: Array<UpdateCatalogNotice>;
};

export type UpdateUserInput = {
  address1?: InputMaybe<Scalars['String']>;
  address2?: InputMaybe<Scalars['String']>;
  birthDate?: InputMaybe<Scalars['DateTime']>;
  city?: InputMaybe<Scalars['String']>;
  countryOfResidence?: InputMaybe<Scalars['String']>;
  email?: InputMaybe<Scalars['String']>;
  email2?: InputMaybe<Scalars['String']>;
  firstName?: InputMaybe<Scalars['String']>;
  firstName2?: InputMaybe<Scalars['String']>;
  id: Scalars['Int'];
  lastName?: InputMaybe<Scalars['String']>;
  lastName2?: InputMaybe<Scalars['String']>;
  nationality?: InputMaybe<Scalars['String']>;
  phone?: InputMaybe<Scalars['String']>;
  phone2?: InputMaybe<Scalars['String']>;
  zipCode?: InputMaybe<Scalars['String']>;
};

export type UpdateUserNotificationsInput = {
  hasEmailNotif4h?: InputMaybe<Scalars['Boolean']>;
  hasEmailNotif24h?: InputMaybe<Scalars['Boolean']>;
  hasEmailNotifOuverture?: InputMaybe<Scalars['Boolean']>;
  userId: Scalars['Int'];
};

export type UpdateUserResult = MailAlreadyInUseError | User;

export type User = {
  __typename?: 'User';
  address1?: Maybe<Scalars['String']>;
  address2?: Maybe<Scalars['String']>;
  birthDate?: Maybe<Scalars['DateTime']>;
  city?: Maybe<Scalars['String']>;
  countryOfResidence?: Maybe<Scalars['String']>;
  email: Scalars['String'];
  email2?: Maybe<Scalars['String']>;
  firstName: Scalars['String'];
  firstName2?: Maybe<Scalars['String']>;
  id: Scalars['Int'];
  lastName: Scalars['String'];
  lastName2?: Maybe<Scalars['String']>;
  nationality?: Maybe<Scalars['String']>;
  notifications: UserNotifications;
  phone?: Maybe<Scalars['String']>;
  phone2?: Maybe<Scalars['String']>;
  zipCode?: Maybe<Scalars['String']>;
};

export enum UserErrorType {
  MailAlreadyInUse = 'MailAlreadyInUse',
  UserNotFound = 'UserNotFound'
}

export type UserGroup = {
  __typename?: 'UserGroup';
  balance: Scalars['Float'];
  group: Group;
  groupId: Scalars['Int'];
  hasValidMembership: Scalars['Boolean'];
  userId: Scalars['Int'];
};

export type UserList = {
  __typename?: 'UserList';
  count?: Maybe<Scalars['Float']>;
  data?: Maybe<Scalars['String']>;
  type: Scalars['String'];
};

export type UserNotifications = {
  __typename?: 'UserNotifications';
  hasEmailNotif4h: Scalars['Boolean'];
  hasEmailNotif24h: Scalars['Boolean'];
  hasEmailNotifOuverture: Scalars['Boolean'];
};

export type UserOrder = {
  __typename?: 'UserOrder';
  distributionId: Scalars['Int'];
  id: Scalars['Int'];
  product: Product;
  productId: Scalars['Int'];
  productPrice: Scalars['Float'];
  quantity: Scalars['Float'];
  smartQt: Scalars['String'];
  subscriptionId?: Maybe<Scalars['Int']>;
  userId: Scalars['Int'];
};

export type Vendor = {
  __typename?: 'Vendor';
  activeCatalogs: Array<Catalog>;
  address1?: Maybe<Scalars['String']>;
  address2?: Maybe<Scalars['String']>;
  allCatalogs: Array<Catalog>;
  allDistributions: Array<VendorDistributions>;
  cdate: Scalars['DateTime'];
  city: Scalars['String'];
  companyNumber?: Maybe<Scalars['String']>;
  country?: Maybe<Scalars['String']>;
  desc?: Maybe<Scalars['String']>;
  disabled?: Maybe<VendorDisabledReason>;
  documents: Array<EntityFile>;
  email?: Maybe<Scalars['String']>;
  id: Scalars['Int'];
  image?: Maybe<Scalars['String']>;
  imageFile?: Maybe<File>;
  imageId?: Maybe<Scalars['Int']>;
  lat?: Maybe<Scalars['Float']>;
  linkText?: Maybe<Scalars['String']>;
  linkUrl?: Maybe<Scalars['String']>;
  lng?: Maybe<Scalars['Float']>;
  longDesc?: Maybe<Scalars['String']>;
  media: Array<VendorImage>;
  name: Scalars['String'];
  nextDistributions: Array<VendorDistributions>;
  peopleName?: Maybe<Scalars['String']>;
  phone?: Maybe<Scalars['String']>;
  portrait: Scalars['String'];
  production2?: Maybe<Scalars['Int']>;
  production3?: Maybe<Scalars['Int']>;
  profession?: Maybe<Scalars['Int']>;
  showEmail: Scalars['Boolean'];
  showPhone: Scalars['Boolean'];
  zipCode?: Maybe<Scalars['String']>;
};


export type VendorAllDistributionsArgs = {
  fromDate?: InputMaybe<Scalars['DateTime']>;
};

export enum VendorAddressProblem {
  NOT_FOUND = 'NOT_FOUND',
  UNAVAILABLE = 'UNAVAILABLE'
}

export enum VendorDisabledReason {
  Banned = 'Banned',
  Inactive = 'Inactive',
  IncompleteLegalInfos = 'IncompleteLegalInfos',
  NotCompliantWithPolicy = 'NotCompliantWithPolicy'
}

export type VendorDistributions = {
  __typename?: 'VendorDistributions';
  distributions: Array<Distribution>;
  group: Group;
};

export type VendorDuplicate = {
  __typename?: 'VendorDuplicate';
  field: VendorDuplicateField;
  vendor: VendorSearchResult;
};

export enum VendorDuplicateField {
  COMPANY_NUMBER = 'COMPANY_NUMBER',
  EMAIL = 'EMAIL'
}

export type VendorImage = {
  __typename?: 'VendorImage';
  id: Scalars['Float'];
  name?: Maybe<Scalars['String']>;
  url: Scalars['String'];
};

export type VendorProfession = {
  __typename?: 'VendorProfession';
  id: Scalars['Int'];
  name: Scalars['String'];
};

export type VendorSearchResult = {
  __typename?: 'VendorSearchResult';
  city: Scalars['String'];
  disabled?: Maybe<VendorDisabledReason>;
  id: Scalars['Int'];
  image?: Maybe<Scalars['String']>;
  name: Scalars['String'];
  zipCode: Scalars['String'];
};

export type Volunteer = {
  __typename?: 'Volunteer';
  multiDistribId: Scalars['Int'];
  user: User;
  userId: Scalars['Int'];
  volunteerRole: VolunteerRole;
  volunteerRoleId: Scalars['Int'];
};

export type VolunteerRole = {
  __typename?: 'VolunteerRole';
  catalogId?: Maybe<Scalars['Int']>;
  groupId: Scalars['Int'];
  id: Scalars['Int'];
  name: Scalars['String'];
};

export type WaitingList = {
  __typename?: 'WaitingList';
  amapId: Scalars['Int'];
  date: Scalars['DateTime'];
  message: Scalars['String'];
  user: User;
  userId: Scalars['Int'];
};

export type LocateAddressQueryVariables = Exact<{
  address: PlaceAddressInput;
}>;


export type LocateAddressQuery = { __typename?: 'Query', locateAddress: { __typename?: 'LocatedAddress', location: PlaceLocation, lat?: number | null, lng?: number | null } };

export type UserFragment = { __typename?: 'User', id: number, email: string, firstName: string, lastName: string, address1?: string | null, address2?: string | null, zipCode?: string | null, city?: string | null, nationality?: string | null, countryOfResidence?: string | null, birthDate?: any | null, email2?: string | null, firstName2?: string | null, lastName2?: string | null, phone?: string | null, phone2?: string | null };

export type LoginMutationVariables = Exact<{
  input: LoginInput;
}>;


export type LoginMutation = { __typename?: 'Mutation', login: { __typename?: 'User', id: number } };

export type LogoutMutationVariables = Exact<{ [key: string]: never; }>;


export type LogoutMutation = { __typename?: 'Mutation', logout?: number | null };

export type RegisterMutationVariables = Exact<{
  input: RegisterInput;
}>;


export type RegisterMutation = { __typename?: 'Mutation', register: { __typename?: 'User', id: number } };

export type RecordBadLoginMutationVariables = Exact<{ [key: string]: never; }>;


export type RecordBadLoginMutation = { __typename?: 'Mutation', recordBadLogin: number };

export type LoginAsMutationVariables = Exact<{
  userId: Scalars['Int'];
  groupId?: InputMaybe<Scalars['Int']>;
}>;


export type LoginAsMutation = { __typename?: 'Mutation', loginAs: { __typename?: 'User', id: number } };

export type CreateDocumentMutationVariables = Exact<{
  entityType: Scalars['String'];
  entityId: Scalars['Int'];
  base64EncodedFile: Scalars['String'];
  fileName: Scalars['String'];
  name?: InputMaybe<Scalars['String']>;
  visibility: Scalars['String'];
}>;


export type CreateDocumentMutation = { __typename?: 'Mutation', createDocument: { __typename?: 'EntityFile', id: number, entityType: string, entityId: number, documentType: string, fileId: number, visibility: string, url: string, name?: string | null } };

export type DeleteDocumentMutationVariables = Exact<{
  id: Scalars['Int'];
}>;


export type DeleteDocumentMutation = { __typename?: 'Mutation', deleteDocument: number };

export type MeQueryVariables = Exact<{ [key: string]: never; }>;


export type MeQuery = { __typename?: 'Query', me: { __typename?: 'User', id: number, email: string, firstName: string, lastName: string, address1?: string | null, address2?: string | null, zipCode?: string | null, city?: string | null, nationality?: string | null, countryOfResidence?: string | null, birthDate?: any | null, email2?: string | null, firstName2?: string | null, lastName2?: string | null, phone?: string | null, phone2?: string | null } };

export type GroupPreviewQueryVariables = Exact<{
  id: Scalars['Int'];
}>;


export type GroupPreviewQuery = { __typename?: 'Query', groupPreview: { __typename?: 'GroupPreview', id: number, name: string } };

export type PlaceQueryVariables = Exact<{
  id: Scalars['Int'];
}>;


export type PlaceQuery = { __typename?: 'Query', place: { __typename?: 'Place', id: number, name: string, address1?: string | null, address2?: string | null, city: string, zipCode: string, lat?: number | null, lng?: number | null } };

export type IsGroupAdminQueryVariables = Exact<{
  groupId: Scalars['Int'];
}>;


export type IsGroupAdminQuery = { __typename?: 'Query', isGroupAdmin: boolean };

export type VendorQueryVariables = Exact<{
  id: Scalars['Int'];
}>;


export type VendorQuery = { __typename?: 'Query', vendor: { __typename?: 'Vendor', id: number, name: string, email?: string | null, showEmail: boolean, city: string, address1?: string | null, address2?: string | null, zipCode?: string | null, phone?: string | null, showPhone: boolean, linkText?: string | null, desc?: string | null, linkUrl?: string | null, country?: string | null, longDesc?: string | null, companyNumber?: string | null, profession?: number | null, production2?: number | null, production3?: number | null, peopleName?: string | null, lat?: number | null, lng?: number | null, image?: string | null } };

export type VendorActiveCatalogsQueryVariables = Exact<{
  vendorId: Scalars['Int'];
}>;


export type VendorActiveCatalogsQuery = { __typename?: 'Query', vendor: { __typename?: 'Vendor', id: number, activeCatalogs: Array<{ __typename?: 'Catalog', id: number, name: string, type: CatalogType, startDate: any, endDate: any, groupId: number, subscriptionsCount: number, vendor: { __typename?: 'Vendor', id: number }, group: { __typename?: 'Group', id: number, name: string } }> } };

export type VendorCatalogsQueryVariables = Exact<{
  vendorId: Scalars['Int'];
}>;


export type VendorCatalogsQuery = { __typename?: 'Query', vendor: { __typename?: 'Vendor', id: number, activeCatalogs: Array<{ __typename?: 'Catalog', id: number, name: string, type: CatalogType, startDate: any, endDate: any, subscriptionsCount: number, vendor: { __typename?: 'Vendor', id: number }, group: { __typename?: 'Group', id: number, name: string } }>, allCatalogs: Array<{ __typename?: 'Catalog', id: number, name: string, type: CatalogType, startDate: any, endDate: any, subscriptionsCount: number, vendor: { __typename?: 'Vendor', id: number }, group: { __typename?: 'Group', id: number, name: string } }> } };

export type VendorDocumentsQueryVariables = Exact<{
  vendorId: Scalars['Int'];
}>;


export type VendorDocumentsQuery = { __typename?: 'Query', vendor: { __typename?: 'Vendor', id: number, documents: Array<{ __typename?: 'EntityFile', id: number, documentType: string, visibility: string, name?: string | null, url: string }>, activeCatalogs: Array<{ __typename?: 'Catalog', id: number, name: string, group: { __typename?: 'Group', id: number, name: string }, documents: Array<{ __typename?: 'EntityFile', id: number, documentType: string, visibility: string, name?: string | null, url: string }> }> } };

export type VendorImagesQueryVariables = Exact<{
  vendorId: Scalars['Int'];
}>;


export type VendorImagesQuery = { __typename?: 'Query', vendor: { __typename?: 'Vendor', id: number, media: Array<{ __typename?: 'VendorImage', id: number, name?: string | null, url: string }> } };

export type VendorProductsSampleQueryVariables = Exact<{
  vendorId: Scalars['Int'];
}>;


export type VendorProductsSampleQuery = { __typename?: 'Query', vendorProductsSample: Array<{ __typename?: 'Product', id: number, name: string, desc?: string | null, organic: boolean, bulk: boolean, variablePrice: boolean, image: string, price: number, currency: string, qt: number, unitType: number }> };

export type InitVendorPageQueryVariables = Exact<{
  vendorId: Scalars['Int'];
}>;


export type InitVendorPageQuery = { __typename?: 'Query', vendor: { __typename?: 'Vendor', id: number, name: string, nextDistributions: Array<{ __typename?: 'VendorDistributions', group: { __typename?: 'Group', id: number, name: string }, distributions: Array<{ __typename?: 'Distribution', id: number, date: any, catalogId: number, orderEndDate: any, orderStartDate: any, end: any, catalog: { __typename?: 'Catalog', id: number, name: string }, place: { __typename?: 'Place', id: number, name: string, address1?: string | null, city: string, zipCode: string, lng?: number | null, lat?: number | null }, multiDistrib: { __typename?: 'MultiDistrib', id: number, distribStartDate: any, distribEndDate: any } }> }> } };

export type CatalogDistributionsFragment = { __typename?: 'CatalogDistributions', catalogId: number, vendorName: string, isClassic: boolean, hasCommittedDates: boolean, catalogMinOrdersTotal: number, hasSubscriptions: boolean, alternatingSubscriptionsCount: number, contact?: { __typename?: 'CatalogDistributionsContact', name: string, email: string } | null, distributions: Array<{ __typename?: 'CatalogDistribution', multiDistribId: number, distributionId?: number | null, start: any, end: any, placeName: string, ordersCount: number, lock?: CatalogDistributionLock | null }> };

export type CatalogDistributionsQueryVariables = Exact<{
  catalogId: Scalars['Int'];
}>;


export type CatalogDistributionsQuery = { __typename?: 'Query', catalogDistributions: { __typename?: 'CatalogDistributions', catalogId: number, vendorName: string, isClassic: boolean, hasCommittedDates: boolean, catalogMinOrdersTotal: number, hasSubscriptions: boolean, alternatingSubscriptionsCount: number, contact?: { __typename?: 'CatalogDistributionsContact', name: string, email: string } | null, distributions: Array<{ __typename?: 'CatalogDistribution', multiDistribId: number, distributionId?: number | null, start: any, end: any, placeName: string, ordersCount: number, lock?: CatalogDistributionLock | null }> } };

export type UpdateCatalogDistributionsMutationVariables = Exact<{
  catalogId: Scalars['Int'];
  addedMultiDistribIds: Array<Scalars['Int']> | Scalars['Int'];
  removedMultiDistribIds: Array<Scalars['Int']> | Scalars['Int'];
}>;


export type UpdateCatalogDistributionsMutation = { __typename?: 'Mutation', updateCatalogDistributions: { __typename?: 'CatalogDistributions', catalogId: number, vendorName: string, isClassic: boolean, hasCommittedDates: boolean, catalogMinOrdersTotal: number, hasSubscriptions: boolean, alternatingSubscriptionsCount: number, contact?: { __typename?: 'CatalogDistributionsContact', name: string, email: string } | null, distributions: Array<{ __typename?: 'CatalogDistribution', multiDistribId: number, distributionId?: number | null, start: any, end: any, placeName: string, ordersCount: number, lock?: CatalogDistributionLock | null }> } };

export type CatalogFormFieldsFragment = { __typename?: 'CatalogForm', id?: number | null, name: string, type: CatalogType, vendorName: string, vendorCity: string, contactId?: number | null, startDate: string, endDate: string, firstDistribId?: number | null, description?: string | null, usersCanOrder: boolean, stockManagement: boolean, displayPricesOnGroupPage: boolean, notifyVendorOnOrderEnd: boolean, notifyContactOnOrderEnd: boolean, contractPdfEnabled: boolean, orderStartDaysBeforeDistrib?: number | null, orderEndHoursBeforeDistrib?: number | null, distribMinOrdersTotal: number, catalogMinOrdersTotal: number, paymentsClosed?: boolean | null, firstDistributionDay?: string | null, lastDistributionDay?: string | null, members: Array<{ __typename?: 'CatalogFormMember', id: number, firstName: string, lastName: string, firstName2?: string | null, lastName2?: string | null }>, multiDistribs: Array<{ __typename?: 'CatalogFormMultiDistrib', id: number, day: string, date: any, isParticipating: boolean, orderStartDate?: any | null, orderEndDate?: any | null, defaultOrderStartDate?: any | null, defaultOrderEndDate?: any | null }> };

export type CatalogFormQueryVariables = Exact<{
  catalogId: Scalars['Int'];
}>;


export type CatalogFormQuery = { __typename?: 'Query', catalogForm: { __typename?: 'CatalogForm', id?: number | null, name: string, type: CatalogType, vendorName: string, vendorCity: string, contactId?: number | null, startDate: string, endDate: string, firstDistribId?: number | null, description?: string | null, usersCanOrder: boolean, stockManagement: boolean, displayPricesOnGroupPage: boolean, notifyVendorOnOrderEnd: boolean, notifyContactOnOrderEnd: boolean, contractPdfEnabled: boolean, orderStartDaysBeforeDistrib?: number | null, orderEndHoursBeforeDistrib?: number | null, distribMinOrdersTotal: number, catalogMinOrdersTotal: number, paymentsClosed?: boolean | null, firstDistributionDay?: string | null, lastDistributionDay?: string | null, members: Array<{ __typename?: 'CatalogFormMember', id: number, firstName: string, lastName: string, firstName2?: string | null, lastName2?: string | null }>, multiDistribs: Array<{ __typename?: 'CatalogFormMultiDistrib', id: number, day: string, date: any, isParticipating: boolean, orderStartDate?: any | null, orderEndDate?: any | null, defaultOrderStartDate?: any | null, defaultOrderEndDate?: any | null }> } };

export type UpdateCatalogMutationVariables = Exact<{
  catalogId: Scalars['Int'];
  input: UpdateCatalogInput;
}>;


export type UpdateCatalogMutation = { __typename?: 'Mutation', updateCatalog: { __typename?: 'UpdateCatalogResult', notices: Array<UpdateCatalogNotice>, catalog: { __typename?: 'CatalogForm', id?: number | null, name: string, type: CatalogType, vendorName: string, vendorCity: string, contactId?: number | null, startDate: string, endDate: string, firstDistribId?: number | null, description?: string | null, usersCanOrder: boolean, stockManagement: boolean, displayPricesOnGroupPage: boolean, notifyVendorOnOrderEnd: boolean, notifyContactOnOrderEnd: boolean, contractPdfEnabled: boolean, orderStartDaysBeforeDistrib?: number | null, orderEndHoursBeforeDistrib?: number | null, distribMinOrdersTotal: number, catalogMinOrdersTotal: number, paymentsClosed?: boolean | null, firstDistributionDay?: string | null, lastDistributionDay?: string | null, members: Array<{ __typename?: 'CatalogFormMember', id: number, firstName: string, lastName: string, firstName2?: string | null, lastName2?: string | null }>, multiDistribs: Array<{ __typename?: 'CatalogFormMultiDistrib', id: number, day: string, date: any, isParticipating: boolean, orderStartDate?: any | null, orderEndDate?: any | null, defaultOrderStartDate?: any | null, defaultOrderEndDate?: any | null }> } } };

export type NewCatalogFormQueryVariables = Exact<{
  groupId: Scalars['Int'];
  vendorId: Scalars['Int'];
  type: CatalogType;
}>;


export type NewCatalogFormQuery = { __typename?: 'Query', newCatalogForm: { __typename?: 'CatalogForm', id?: number | null, name: string, type: CatalogType, vendorName: string, vendorCity: string, contactId?: number | null, startDate: string, endDate: string, firstDistribId?: number | null, description?: string | null, usersCanOrder: boolean, stockManagement: boolean, displayPricesOnGroupPage: boolean, notifyVendorOnOrderEnd: boolean, notifyContactOnOrderEnd: boolean, contractPdfEnabled: boolean, orderStartDaysBeforeDistrib?: number | null, orderEndHoursBeforeDistrib?: number | null, distribMinOrdersTotal: number, catalogMinOrdersTotal: number, paymentsClosed?: boolean | null, firstDistributionDay?: string | null, lastDistributionDay?: string | null, members: Array<{ __typename?: 'CatalogFormMember', id: number, firstName: string, lastName: string, firstName2?: string | null, lastName2?: string | null }>, multiDistribs: Array<{ __typename?: 'CatalogFormMultiDistrib', id: number, day: string, date: any, isParticipating: boolean, orderStartDate?: any | null, orderEndDate?: any | null, defaultOrderStartDate?: any | null, defaultOrderEndDate?: any | null }> } };

export type CreateCatalogMutationVariables = Exact<{
  groupId: Scalars['Int'];
  input: CreateCatalogInput;
}>;


export type CreateCatalogMutation = { __typename?: 'Mutation', createCatalog: number };

export type CatalogProductsCsvQueryVariables = Exact<{
  catalogId: Scalars['Int'];
}>;


export type CatalogProductsCsvQuery = { __typename?: 'Query', catalog: { __typename?: 'Catalog', id: number, name: string }, catalogProductsForExport: Array<{ __typename?: 'ExportedProduct', name: string, price: number, ref?: string | null, desc?: string | null, vat: number, qt?: number | null, unitType?: number | null, organic: boolean, bulk: boolean, variablePrice: boolean, active: boolean, imagePath?: string | null }> };

export type ImportCatalogProductsMutationVariables = Exact<{
  catalogId: Scalars['Int'];
  products: Array<ProductImportInput> | ProductImportInput;
}>;


export type ImportCatalogProductsMutation = { __typename?: 'Mutation', importCatalogProducts: { __typename?: 'ProductImportResult', importedCount: number, warnings: Array<{ __typename?: 'ProductImportWarning', index: number, code: ProductImportWarningCode }> } };

export type CatalogStatsQueryVariables = Exact<{
  catalogId: Scalars['Int'];
}>;


export type CatalogStatsQuery = { __typename?: 'Query', catalogStats: { __typename?: 'CatalogStats', catalogId: number, catalogName: string, isClassic: boolean, ordersTotal: number, distributedTotal: number, membersCount: number, subscriptionsCount: number, products: Array<{ __typename?: 'CatalogStatsProduct', productId: number, name: string, ref?: string | null, qt?: number | null, unitType?: number | null, isMeasured: boolean, active: boolean, quantity: number, distributedQuantity: number, ordersTotal: number, subscriptionsCount: number, distributionsCount: number }>, distributions: Array<{ __typename?: 'CatalogStatsDistribution', distributionId: number, start: any, isPast: boolean, ordersCount: number, ordersTotal: number, absencesCount: number }> } };

export type CatalogSummaryQueryVariables = Exact<{
  catalogId: Scalars['Int'];
}>;


export type CatalogSummaryQuery = { __typename?: 'Query', catalogSummary: { __typename?: 'CatalogSummary', catalogId: number, isClassic: boolean, startDate: string, endDate: string, isEnded: boolean, distribMinOrdersTotal: number, catalogMinOrdersTotal: number, contactMemberId?: number | null, vendorPageId?: number | null, activeProductsCount: number, distributionsCount: number, pastDistributionsCount: number, subscriptionsCount: number, alternatingSubscriptionsCount: number, absences?: { __typename?: 'CatalogSummaryAbsences', maxCount: number, startDate: string, endDate: string } | null, contact?: { __typename?: 'CatalogSummaryContact', name: string, email?: string | null, phone?: string | null } | null, vendor: { __typename?: 'CatalogSummaryContact', name: string, email?: string | null, phone?: string | null }, nextDistribution?: { __typename?: 'CatalogSummaryDistribution', distributionId: number, start: any, end: any, placeName: string, ordersCount: number, ordersTotal: number, absencesCount: number, orderEnd?: any | null } | null, payments: { __typename?: 'CatalogSummaryPayments', ordersTotal: number, paymentsTotal: number, dueTotal: number, overpaidTotal: number, debtorsCount: number, areClosed: boolean, isOverdue: boolean }, vacancies: Array<{ __typename?: 'CatalogSummaryVacancy', multiDistribId: number, start: any, roleNames: Array<string> }> } };

export type CatalogHomeVisibilityQueryVariables = Exact<{
  catalogId: Scalars['Int'];
}>;


export type CatalogHomeVisibilityQuery = { __typename?: 'Query', catalogHomeVisibility: { __typename?: 'CatalogHomeVisibility', visible: boolean, hiddenReasons: Array<CatalogHiddenReason>, startDate: any, endDate: any, nextOrdersOpening?: any | null } };

export type AttendanceClassicContractQueryVariables = Exact<{
  catalogId: Scalars['Int'];
  startDate?: InputMaybe<Scalars['DateTime']>;
  endDate?: InputMaybe<Scalars['DateTime']>;
}>;


export type AttendanceClassicContractQuery = { __typename?: 'Query', attendanceClassicContract: { __typename?: 'AttendanceClassicContract', catalog: { __typename?: 'Catalog', id: number, name: string, startDate: any, endDate: any, user?: { __typename?: 'Contact', id: number, firstName: string, lastName: string, phone?: string | null, email?: string | null } | null, vendor: { __typename?: 'Vendor', id: number, name: string, phone?: string | null, email?: string | null }, group: { __typename?: 'Group', id: number, name: string, txtDistrib?: string | null }, products: Array<{ __typename?: 'Product', id: number, name: string, unitType: number, qt: number }> }, distributions: Array<{ __typename?: 'Distribution', id: number, date: any, userOrders: Array<{ __typename?: 'UserOrder', id: number, userId: number, smartQt: string, productId: number, quantity: number }> }>, subscriptions: Array<{ __typename?: 'CsaSubscriptionType', id: number, absentDistribIds?: string | null, user: { __typename?: 'User', id: number, lastName: string, firstName: string, lastName2?: string | null, firstName2?: string | null, phone?: string | null }, user2?: { __typename?: 'User', id: number, lastName: string, firstName: string, lastName2?: string | null, firstName2?: string | null, phone?: string | null } | null }> } };

export type AttendanceVariableContractQueryVariables = Exact<{
  catalogId: Scalars['Int'];
  distributionId: Scalars['Int'];
}>;


export type AttendanceVariableContractQuery = { __typename?: 'Query', attendanceVariableContract: { __typename?: 'AttendanceVariableContract', catalog: { __typename?: 'Catalog', id: number, name: string, startDate: any, endDate: any, user?: { __typename?: 'Contact', id: number, firstName: string, lastName: string, phone?: string | null, email?: string | null } | null, vendor: { __typename?: 'Vendor', id: number, name: string, phone?: string | null, email?: string | null }, group: { __typename?: 'Group', id: number, name: string, txtDistrib?: string | null } }, subscriptions: Array<{ __typename?: 'CsaSubscriptionType', id: number, balance: number, absentDistribIds?: string | null, user: { __typename?: 'User', id: number, lastName: string, firstName: string, lastName2?: string | null, firstName2?: string | null, phone?: string | null } }>, distribution: { __typename?: 'Distribution', id: number, date: any, userOrders: Array<{ __typename?: 'UserOrder', id: number, userId: number, quantity: number, smartQt: string, subscriptionId?: number | null, productPrice: number, product: { __typename?: 'Product', id: number, name: string, qt: number, unitType: number, price: number, ref?: string | null, multiWeight: boolean } }>, multiDistrib: { __typename?: 'MultiDistrib', id: number, volunteers: Array<{ __typename?: 'Volunteer', volunteerRole: { __typename?: 'VolunteerRole', id: number, name: string, catalogId?: number | null, groupId: number }, user: { __typename?: 'User', id: number, lastName: string, firstName: string, phone?: string | null, email: string } }> } } } };

export type GetCatalogSubscriptionsQueryVariables = Exact<{
  id: Scalars['Int'];
}>;


export type GetCatalogSubscriptionsQuery = { __typename?: 'Query', catalog: { __typename?: 'Catalog', id: number, type: CatalogType, name: string, subscriptions: Array<{ __typename?: 'CsaSubscriptionType', id: number, startDate: any, endDate: any, user: { __typename?: 'User', id: number, firstName: string, lastName: string } }> } };

export type CreateGroupMutationVariables = Exact<{
  input: CreateGroupInput;
}>;


export type CreateGroupMutation = { __typename?: 'Mutation', createGroup: { __typename?: 'CreateGroupResult', groupId: number, location: PlaceLocation } };

export type GroupDisabledQueryVariables = Exact<{
  id: Scalars['Int'];
}>;


export type GroupDisabledQuery = { __typename?: 'Query', canManageAllCatalogs: boolean, groupPreview: { __typename?: 'GroupPreview', id: number, disabled?: GroupDisabledReason | null, extUrl?: string | null } };

export type PlaceFragment = { __typename?: 'Place', id: number, name: string, lat?: number | null, lng?: number | null, address1?: string | null, address2?: string | null, zipCode: string, city: string };

export type SearchAddressesQueryVariables = Exact<{
  search: Scalars['String'];
}>;


export type SearchAddressesQuery = { __typename?: 'Query', searchAddresses: Array<{ __typename?: 'AddressSuggestion', label: string, lat: number, lng: number }> };

export type GroupsOnMapQueryVariables = Exact<{ [key: string]: never; }>;


export type GroupsOnMapQuery = { __typename?: 'Query', groupsOnMap: Array<{ __typename?: 'GroupPreviewMap', id: number, name: string, image?: string | null, placeId: number, place: { __typename?: 'Place', id: number, name: string, lat?: number | null, lng?: number | null, address1?: string | null, address2?: string | null, zipCode: string, city: string } }> };

export type GroupPlaceFragment = { __typename?: 'GroupPlace', id: number, name: string, address1?: string | null, address2?: string | null, zipCode: string, city: string, country?: string | null, lat?: number | null, lng?: number | null, isDeletable: boolean, distributionsCount: number, upcomingDistributionsCount: number };

export type GroupPlacesQueryVariables = Exact<{
  groupId: Scalars['Int'];
}>;


export type GroupPlacesQuery = { __typename?: 'Query', groupPlaces: Array<{ __typename?: 'GroupPlace', id: number, name: string, address1?: string | null, address2?: string | null, zipCode: string, city: string, country?: string | null, lat?: number | null, lng?: number | null, isDeletable: boolean, distributionsCount: number, upcomingDistributionsCount: number }> };

export type CreatePlaceMutationVariables = Exact<{
  groupId: Scalars['Int'];
  input: PlaceInput;
}>;


export type CreatePlaceMutation = { __typename?: 'Mutation', createPlace: { __typename?: 'SavePlaceResult', location: PlaceLocation, place: { __typename?: 'GroupPlace', id: number, name: string, address1?: string | null, address2?: string | null, zipCode: string, city: string, country?: string | null, lat?: number | null, lng?: number | null, isDeletable: boolean, distributionsCount: number, upcomingDistributionsCount: number } } };

export type UpdatePlaceMutationVariables = Exact<{
  id: Scalars['Int'];
  input: PlaceInput;
}>;


export type UpdatePlaceMutation = { __typename?: 'Mutation', updatePlace: { __typename?: 'SavePlaceResult', location: PlaceLocation, place: { __typename?: 'GroupPlace', id: number, name: string, address1?: string | null, address2?: string | null, zipCode: string, city: string, country?: string | null, lat?: number | null, lng?: number | null, isDeletable: boolean, distributionsCount: number, upcomingDistributionsCount: number } } };

export type DeletePlaceMutationVariables = Exact<{
  id: Scalars['Int'];
  moveToPlaceId?: InputMaybe<Scalars['Int']>;
}>;


export type DeletePlaceMutation = { __typename?: 'Mutation', deletePlace: number };

export type SetProductImageMutationVariables = Exact<{
  productId: Scalars['Int'];
  base64EncodedImage: Scalars['String'];
  mimeType: Scalars['String'];
  fileName: Scalars['String'];
  maxWidth: Scalars['Int'];
}>;


export type SetProductImageMutation = { __typename?: 'Mutation', setProductImage: { __typename?: 'Product', id: number } };

export type SetGroupImageMutationVariables = Exact<{
  groupId: Scalars['Int'];
  base64EncodedImage: Scalars['String'];
  mimeType: Scalars['String'];
  fileName: Scalars['String'];
  maxWidth: Scalars['Int'];
}>;


export type SetGroupImageMutation = { __typename?: 'Mutation', setGroupImage: { __typename?: 'Group', id: number } };

export type SetVendorImageMutationVariables = Exact<{
  vendorId: Scalars['Int'];
  base64EncodedImage: Scalars['String'];
  mimeType: Scalars['String'];
  fileName: Scalars['String'];
  maxWidth: Scalars['Int'];
}>;


export type SetVendorImageMutation = { __typename?: 'Mutation', setVendorImage: { __typename?: 'Vendor', id: number } };

export type CreateVendorImageMutationVariables = Exact<{
  vendorId: Scalars['Int'];
  base64EncodedImage: Scalars['String'];
  mimeType: Scalars['String'];
  fileName: Scalars['String'];
  maxWidth: Scalars['Int'];
}>;


export type CreateVendorImageMutation = { __typename?: 'Mutation', createVendorImage: { __typename?: 'VendorImage', name?: string | null, url: string } };

export type GetInvitedUserToRegisterQueryVariables = Exact<{
  email: Scalars['String'];
  groupId: Scalars['Int'];
  invitationKey: Scalars['String'];
}>;


export type GetInvitedUserToRegisterQuery = { __typename?: 'Query', getInvitedUserToRegister?: { __typename?: 'InvitedUser', firstName: string, lastName: string, email: string, phone?: string | null, address1?: string | null, address2?: string | null, zipCode?: string | null, city?: string | null, firstName2?: string | null, lastName2?: string | null, email2?: string | null, phone2?: string | null } | null };

export type IsEmailRegisteredQueryVariables = Exact<{
  email: Scalars['String'];
}>;


export type IsEmailRegisteredQuery = { __typename?: 'Query', isEmailRegistered: boolean };

export type MassPaymentsFormQueryVariables = Exact<{
  catalogId: Scalars['Int'];
}>;


export type MassPaymentsFormQuery = { __typename?: 'Query', massPaymentsForm: { __typename?: 'MassPaymentsForm', catalogId: number, paymentTypes: Array<PaymentTypeId>, subscriptions: Array<{ __typename?: 'MassPaymentsSubscription', subscriptionId: number, userId: number, isSplit: boolean, startDate: string, endDate: string, balance: number, user: { __typename?: 'MassPaymentsMember', firstName: string, lastName: string }, user2?: { __typename?: 'MassPaymentsMember', firstName: string, lastName: string } | null }> } };

export type RecordMassPaymentsMutationVariables = Exact<{
  catalogId: Scalars['Int'];
  input: MassPaymentsInput;
}>;


export type RecordMassPaymentsMutation = { __typename?: 'Mutation', recordMassPayments: number };

export type MemberBalancesQueryVariables = Exact<{
  groupId: Scalars['Int'];
}>;


export type MemberBalancesQuery = { __typename?: 'Query', memberBalances: Array<{ __typename?: 'MemberBalance', userId: number, firstName: string, lastName: string, balance: number }> };

export type InitMembersQueryVariables = Exact<{
  groupId: Scalars['Int'];
}>;


export type InitMembersQuery = { __typename?: 'Query', me: { __typename?: 'User', id: number, email: string, firstName: string, lastName: string, address1?: string | null, address2?: string | null, zipCode?: string | null, city?: string | null, nationality?: string | null, countryOfResidence?: string | null, birthDate?: any | null, email2?: string | null, firstName2?: string | null, lastName2?: string | null, phone?: string | null, phone2?: string | null }, groupPreviewMembers: { __typename?: 'GroupPreviewMembers', membershipFee?: number | null, hasMembership: boolean }, getUserLists: Array<{ __typename?: 'UserList', type: string, count?: number | null, data?: string | null }> };

export type GetUserListCountQueryVariables = Exact<{
  groupId: Scalars['Int'];
  listType: Scalars['String'];
}>;


export type GetUserListCountQuery = { __typename?: 'Query', getUserListCount: { __typename?: 'UserList', type: string, count?: number | null, data?: string | null } };

export type GetMembersOfGroupByListTypeQueryVariables = Exact<{
  listType: Scalars['String'];
  groupId: Scalars['Int'];
  data?: InputMaybe<Scalars['String']>;
}>;


export type GetMembersOfGroupByListTypeQuery = { __typename?: 'Query', getUserListInGroupByListType: Array<{ __typename?: 'User', id: number, firstName: string, lastName: string, firstName2?: string | null, lastName2?: string | null, city?: string | null, zipCode?: string | null, address1?: string | null, address2?: string | null, email: string, phone?: string | null, email2?: string | null, phone2?: string | null }> };

export type GetWaitingListsOfGroupQueryVariables = Exact<{
  groupId: Scalars['Int'];
}>;


export type GetWaitingListsOfGroupQuery = { __typename?: 'Query', getWaitingListsOfGroup: Array<{ __typename?: 'WaitingList', date: any, message: string, user: { __typename?: 'User', id: number, firstName: string, lastName: string, firstName2?: string | null, lastName2?: string | null, email: string, phone?: string | null } }> };

export type MoveBackToWaitingListMutationVariables = Exact<{
  userIds: Array<Scalars['Int']> | Scalars['Int'];
  groupId: Scalars['Int'];
  message: Scalars['String'];
}>;


export type MoveBackToWaitingListMutation = { __typename?: 'Mutation', moveBackToWaitingList: { __typename?: 'MoveBackToWaitingListResponse', success: Array<{ __typename?: 'WaitingList', amapId: number, userId: number }>, errors: Array<{ __typename?: 'MoveBackToWaitingListError', userId: number, message: string }> } };

export type RemoveUsersFromGroupMutationVariables = Exact<{
  userIds: Array<Scalars['Int']> | Scalars['Int'];
  groupId: Scalars['Int'];
}>;


export type RemoveUsersFromGroupMutation = { __typename?: 'Mutation', removeUsersFromGroup: { __typename?: 'RemoveUsersFromGroupResponse', success: Array<{ __typename?: 'UserGroup', groupId: number, userId: number }>, errors: Array<{ __typename?: 'RemoveUsersFromGroupError', userId: number, message: string }> } };

export type ApproveRequestMutationVariables = Exact<{
  userId: Scalars['Int'];
  groupId: Scalars['Int'];
}>;


export type ApproveRequestMutation = { __typename?: 'Mutation', approveRequest: { __typename?: 'UserGroup', userId: number } };

export type CancelRequestMutationVariables = Exact<{
  userId: Scalars['Int'];
  groupId: Scalars['Int'];
}>;


export type CancelRequestMutation = { __typename?: 'Mutation', cancelRequest: { __typename?: 'WaitingList', userId: number } };

export type CreateMembershipsMutationVariables = Exact<{
  input: CreateMembershipsInput;
}>;


export type CreateMembershipsMutation = { __typename?: 'Mutation', createMemberships: { __typename?: 'CreateMembershipsResponse', success: Array<{ __typename?: 'Membership', date: any, amount: number }>, errors: Array<{ __typename?: 'CreateMembershipsResponseError', userId: number, message: string }> } };

export type GetUsersFromEmailsQueryVariables = Exact<{
  groupId: Scalars['Int'];
  emails: Array<Scalars['String']> | Scalars['String'];
}>;


export type GetUsersFromEmailsQuery = { __typename?: 'Query', getUsersFromEmails: Array<{ __typename?: 'ExistingAccount', id: number, firstName: string, lastName: string, email: string, email2?: string | null }> };

export type SendInvitesToNewMembersMutationVariables = Exact<{
  groupId: Scalars['Int'];
  withAccounts: Array<Scalars['String']> | Scalars['String'];
  withoutAccounts: Array<SendInvitesToNewMembersInput> | SendInvitesToNewMembersInput;
}>;


export type SendInvitesToNewMembersMutation = { __typename?: 'Mutation', sendInvitesToNewMembers: { __typename?: 'SendInvitesToNewMembersResponse', withAccounts: Array<number>, withoutAccounts: Array<string>, invitedAccounts: Array<number> } };

export type ImportAndCreateMembersMutationVariables = Exact<{
  groupId: Scalars['Int'];
  withAccounts: Array<Scalars['String']> | Scalars['String'];
  withoutAccounts: Array<SendInvitesToNewMembersInput> | SendInvitesToNewMembersInput;
}>;


export type ImportAndCreateMembersMutation = { __typename?: 'Mutation', importAndCreateMembers: { __typename?: 'SendInvitesToNewMembersResponse', withAccounts: Array<number>, withoutAccounts: Array<string>, invitedAccounts: Array<number> } };

export type GetUserMembershipsQueryVariables = Exact<{
  userId: Scalars['Int'];
  groupId: Scalars['Int'];
}>;


export type GetUserMembershipsQuery = { __typename?: 'Query', getUserMemberships: Array<{ __typename?: 'Membership', year: number, name: string, amount: number, date: any }> };

export type GetMembershipFormDataQueryVariables = Exact<{
  userId: Scalars['Int'];
  groupId: Scalars['Int'];
}>;


export type GetMembershipFormDataQuery = { __typename?: 'Query', getMembershipFormData: { __typename?: 'MembershipFormData', membershipFee?: number | null, availableYears: Array<{ __typename?: 'MembershipAvailableYears', name: string, id: number }>, distributions: Array<{ __typename?: 'MultiDistrib', id: number, distribStartDate: any }> } };

export type CreateMembershipMutationVariables = Exact<{
  input: CreateMembershipInput;
}>;


export type CreateMembershipMutation = { __typename?: 'Mutation', createMembership: { __typename?: 'Membership', date: any, amount: number } };

export type DeleteMembershipMutationVariables = Exact<{
  userId: Scalars['Int'];
  groupId: Scalars['Int'];
  year: Scalars['Int'];
}>;


export type DeleteMembershipMutation = { __typename?: 'Mutation', deleteMembership: string };

export type InitMessagingServiceQueryVariables = Exact<{
  groupId: Scalars['Int'];
  recipientIds: Array<Scalars['Int']> | Scalars['Int'];
}>;


export type InitMessagingServiceQuery = { __typename?: 'Query', me: { __typename?: 'User', id: number, email: string, firstName: string, lastName: string, address1?: string | null, address2?: string | null, zipCode?: string | null, city?: string | null, nationality?: string | null, countryOfResidence?: string | null, birthDate?: any | null, email2?: string | null, firstName2?: string | null, lastName2?: string | null, phone?: string | null, phone2?: string | null }, groupPreview: { __typename?: 'GroupPreview', id: number, name: string }, getUserLists: Array<{ __typename?: 'UserList', type: string, count?: number | null, data?: string | null }>, getEmailRecipientsByUserIds: Array<{ __typename?: 'User', id: number, firstName: string, lastName: string, firstName2?: string | null, lastName2?: string | null, email: string, email2?: string | null }> };

export type GetLatestMessagesQueryVariables = Exact<{ [key: string]: never; }>;


export type GetLatestMessagesQuery = { __typename?: 'Query', getLatestMessages: Array<{ __typename?: 'Message', date: any, slateContent: string, title: string, attachments?: Array<{ __typename?: 'EmbeddedImageAttachment', cid: string, content: string, contentType?: string | null, filename?: string | null } | { __typename?: 'OtherAttachment', fileName: string, contentType?: string | null, encoding?: string | null, fileContent: string }> | null, group?: { __typename?: 'Group', name: string } | null }> };

export type ContractsUserListsQueryVariables = Exact<{
  groupId: Scalars['Int'];
}>;


export type ContractsUserListsQuery = { __typename?: 'Query', getContractsUserLists: Array<{ __typename?: 'UserList', count?: number | null, type: string, data?: string | null }> };

export type DistributionsUserListsQueryVariables = Exact<{
  groupId: Scalars['Int'];
}>;


export type DistributionsUserListsQuery = { __typename?: 'Query', getDistributionsUserLists: Array<{ __typename?: 'UserList', count?: number | null, type: string, data?: string | null }> };

export type GetUserListInGroupByListTypeQueryVariables = Exact<{
  listType: Scalars['String'];
  groupId: Scalars['Int'];
  data?: InputMaybe<Scalars['String']>;
}>;


export type GetUserListInGroupByListTypeQuery = { __typename?: 'Query', getUserListInGroupByListType: Array<{ __typename?: 'User', id: number, firstName: string, lastName: string, firstName2?: string | null, lastName2?: string | null, email: string, email2?: string | null }> };

export type CreateMessageMutationVariables = Exact<{
  input: CreateMessageInput;
}>;


export type CreateMessageMutation = { __typename?: 'Mutation', createMessage: { __typename?: 'Message', id: number } };

export type GetMessagesForGroupQueryVariables = Exact<{
  groupId: Scalars['Int'];
}>;


export type GetMessagesForGroupQuery = { __typename?: 'Query', getMessagesForGroup: Array<{ __typename?: 'Message', id: number, title: string, date: any }> };

export type GetUserMessagesForGroupQueryVariables = Exact<{
  groupId: Scalars['Int'];
}>;


export type GetUserMessagesForGroupQuery = { __typename?: 'Query', getUserMessagesForGroup: Array<{ __typename?: 'Message', id: number, title: string, date: any }> };

export type GetMessageByIdQueryVariables = Exact<{
  id: Scalars['Int'];
}>;


export type GetMessageByIdQuery = { __typename?: 'Query', message: { __typename?: 'Message', id: number, title: string, date: any, recipientListId?: string | null, slateContent: string, recipients: Array<string>, sender: { __typename?: 'User', id: number, firstName: string, lastName: string }, attachments?: Array<{ __typename?: 'EmbeddedImageAttachment', cid: string, content: string, contentType?: string | null, filename?: string | null } | { __typename?: 'OtherAttachment', fileName: string, contentType?: string | null, encoding?: string | null, fileContent: string }> | null } };

export type GetActiveCatalogsPicturesQueryVariables = Exact<{
  groupId: Scalars['Int'];
}>;


export type GetActiveCatalogsPicturesQuery = { __typename?: 'Query', getActiveCatalogs: Array<{ __typename?: 'Catalog', id: number, vendor: { __typename?: 'Vendor', id: number, name: string, image?: string | null } }> };

export type GetActiveVendorsFromGroupQueryVariables = Exact<{
  groupId: Scalars['Int'];
}>;


export type GetActiveVendorsFromGroupQuery = { __typename?: 'Query', getActiveVendorsFromGroup: Array<{ __typename?: 'Vendor', id: number, name: string, email?: string | null }> };

export type MyContractFieldsFragment = { __typename?: 'MyContract', id: number, catalogId: number, catalogName: string, vendorName: string, vendorImage?: string | null, isConstantOrders: boolean, contractPdfEnabled: boolean, canManagePayments: boolean, startDate: string, endDate: string, isHolder: boolean, isSplit: boolean, balance: number, paymentsClosed: boolean, canMoveAbsences: boolean, user: { __typename?: 'MassPaymentsMember', firstName: string, lastName: string }, user2?: { __typename?: 'MassPaymentsMember', firstName: string, lastName: string } | null };

export type MyContractsQueryVariables = Exact<{
  groupId: Scalars['Int'];
}>;


export type MyContractsQuery = { __typename?: 'Query', me: { __typename?: 'User', id: number, notifications: { __typename?: 'UserNotifications', hasEmailNotif4h: boolean, hasEmailNotif24h: boolean, hasEmailNotifOuverture: boolean } }, myContracts: { __typename?: 'MyContracts', userId: number, balance: number, membership?: { __typename?: 'MyContractsMembership', isValid: boolean, periodName: string } | null, rights: Array<{ __typename?: 'MyContractsRight', right: string, catalogId?: number | null, catalogName?: string | null }>, contracts: Array<{ __typename?: 'MyContract', id: number, catalogId: number, catalogName: string, vendorName: string, vendorImage?: string | null, isConstantOrders: boolean, contractPdfEnabled: boolean, canManagePayments: boolean, startDate: string, endDate: string, isHolder: boolean, isSplit: boolean, balance: number, paymentsClosed: boolean, canMoveAbsences: boolean, user: { __typename?: 'MassPaymentsMember', firstName: string, lastName: string }, user2?: { __typename?: 'MassPaymentsMember', firstName: string, lastName: string } | null }> } };

export type MemberContractsQueryVariables = Exact<{
  groupId: Scalars['Int'];
  userId: Scalars['Int'];
}>;


export type MemberContractsQuery = { __typename?: 'Query', memberContracts: Array<{ __typename?: 'MyContract', id: number, catalogId: number, catalogName: string, vendorName: string, vendorImage?: string | null, isConstantOrders: boolean, contractPdfEnabled: boolean, canManagePayments: boolean, startDate: string, endDate: string, isHolder: boolean, isSplit: boolean, balance: number, paymentsClosed: boolean, canMoveAbsences: boolean, user: { __typename?: 'MassPaymentsMember', firstName: string, lastName: string }, user2?: { __typename?: 'MassPaymentsMember', firstName: string, lastName: string } | null }> };

export type EndedContractsQueryVariables = Exact<{
  groupId: Scalars['Int'];
  userId: Scalars['Int'];
  page: Scalars['Int'];
  onlyUnbalanced: Scalars['Boolean'];
}>;


export type EndedContractsQuery = { __typename?: 'Query', endedContracts: { __typename?: 'EndedContracts', total: number, pageSize: number, contracts: Array<{ __typename?: 'MyContract', id: number, catalogId: number, catalogName: string, vendorName: string, vendorImage?: string | null, isConstantOrders: boolean, contractPdfEnabled: boolean, canManagePayments: boolean, startDate: string, endDate: string, isHolder: boolean, isSplit: boolean, balance: number, paymentsClosed: boolean, canMoveAbsences: boolean, user: { __typename?: 'MassPaymentsMember', firstName: string, lastName: string }, user2?: { __typename?: 'MassPaymentsMember', firstName: string, lastName: string } | null }> } };

export type SubscriptionContractQueryVariables = Exact<{
  subscriptionId: Scalars['Int'];
}>;


export type SubscriptionContractQuery = { __typename?: 'Query', subscriptionContract: { __typename?: 'SubscriptionContractFile', fileName: string, contentBase64: string } };

export type SubscriptionPaymentsQueryVariables = Exact<{
  subscriptionId: Scalars['Int'];
}>;


export type SubscriptionPaymentsQuery = { __typename?: 'Query', subscriptionPayments: { __typename?: 'SubscriptionPayments', subscriptionId: number, catalogId: number, catalogName: string, vendorName: string, isSplit: boolean, shares: Array<{ __typename?: 'SubscriptionPaymentsShare', userId: number, ordersTotal: number, balance: number, canTransferBalance: boolean, user: { __typename?: 'MassPaymentsMember', firstName: string, lastName: string }, payments: Array<{ __typename?: 'SubscriptionPayment', id: number, date: string, label: string, type?: string | null, amount: number }> }> } };

export type UnsettledCatalogsQueryVariables = Exact<{
  groupId: Scalars['Int'];
}>;


export type UnsettledCatalogsQuery = { __typename?: 'Query', unsettledCatalogs: Array<{ __typename?: 'UnsettledCatalog', id: number, name: string, vendorName: string, startDate: string, endDate: string, balance: number, subscriptions: Array<{ __typename?: 'UnsettledCatalogSubscription', subscriptionId: number, userId: number, balance: number, user: { __typename?: 'MassPaymentsMember', firstName: string, lastName: string }, user2?: { __typename?: 'MassPaymentsMember', firstName: string, lastName: string } | null }> }> };

export type DeleteAccountMutationVariables = Exact<{
  userId: Scalars['Int'];
  password: Scalars['String'];
}>;


export type DeleteAccountMutation = { __typename?: 'Mutation', deleteAccount: number };

export type GetUserFromControlKeyQueryVariables = Exact<{
  id: Scalars['Int'];
  controlKey: Scalars['String'];
  groupId?: InputMaybe<Scalars['Int']>;
}>;


export type GetUserFromControlKeyQuery = { __typename?: 'Query', getUserFromControlKey: { __typename?: 'ControlKeyUser', id: number, firstName: string, lastName: string, firstName2?: string | null, lastName2?: string | null, email: string, email2?: string | null, notifications: { __typename?: 'UserNotifications', hasEmailNotif4h: boolean, hasEmailNotif24h: boolean, hasEmailNotifOuverture: boolean } } };

export type ControlKeyUserInfosFragment = { __typename?: 'ControlKeyUser', id: number, firstName: string, lastName: string, firstName2?: string | null, lastName2?: string | null, email: string, email2?: string | null, notifications: { __typename?: 'UserNotifications', hasEmailNotif4h: boolean, hasEmailNotif24h: boolean, hasEmailNotifOuverture: boolean } };

export type UpdateUserNotificationsByControlKeyMutationVariables = Exact<{
  input: UpdateUserNotificationsInput;
  controlKey: Scalars['String'];
}>;


export type UpdateUserNotificationsByControlKeyMutation = { __typename?: 'Mutation', updateUserNotificationsByControlKey: { __typename?: 'ControlKeyUser', id: number, firstName: string, lastName: string, firstName2?: string | null, lastName2?: string | null, email: string, email2?: string | null, notifications: { __typename?: 'UserNotifications', hasEmailNotif4h: boolean, hasEmailNotif24h: boolean, hasEmailNotifOuverture: boolean } } };

export type BaseUserFragment = { __typename?: 'User', id: number, firstName: string, lastName: string, email: string };

export type ContactUserFragment = { __typename?: 'User', phone?: string | null, address1?: string | null, address2?: string | null, zipCode?: string | null, city?: string | null, countryOfResidence?: string | null };

export type PartnerUserFragment = { __typename?: 'User', firstName2?: string | null, lastName2?: string | null, email2?: string | null, phone2?: string | null };

export type NotificationsUserFragment = { __typename?: 'User', notifications: { __typename?: 'UserNotifications', hasEmailNotif4h: boolean, hasEmailNotif24h: boolean, hasEmailNotifOuverture: boolean } };

export type UserAccountQueryVariables = Exact<{ [key: string]: never; }>;


export type UserAccountQuery = { __typename?: 'Query', me: { __typename?: 'User', birthDate?: any | null, nationality?: string | null, id: number, firstName: string, lastName: string, email: string, phone?: string | null, address1?: string | null, address2?: string | null, zipCode?: string | null, city?: string | null, countryOfResidence?: string | null, firstName2?: string | null, lastName2?: string | null, email2?: string | null, phone2?: string | null, notifications: { __typename?: 'UserNotifications', hasEmailNotif4h: boolean, hasEmailNotif24h: boolean, hasEmailNotifOuverture: boolean } }, myGroups: Array<{ __typename?: 'GroupPreview', id: number, name: string, hasAddressRequired: boolean, hasPhoneRequired: boolean }> };

export type UpdateUserMutationVariables = Exact<{
  input: UpdateUserInput;
}>;


export type UpdateUserMutation = { __typename?: 'Mutation', updateUser: { __typename: 'MailAlreadyInUseError' } | { __typename?: 'User', birthDate?: any | null, nationality?: string | null, id: number, firstName: string, lastName: string, email: string, phone?: string | null, address1?: string | null, address2?: string | null, zipCode?: string | null, city?: string | null, countryOfResidence?: string | null, firstName2?: string | null, lastName2?: string | null, email2?: string | null, phone2?: string | null, notifications: { __typename?: 'UserNotifications', hasEmailNotif4h: boolean, hasEmailNotif24h: boolean, hasEmailNotifOuverture: boolean } } };

export type UpdateUserNotificationsMutationVariables = Exact<{
  input: UpdateUserNotificationsInput;
}>;


export type UpdateUserNotificationsMutation = { __typename?: 'Mutation', updateUserNotifications: { __typename?: 'User', birthDate?: any | null, nationality?: string | null, id: number, firstName: string, lastName: string, email: string, phone?: string | null, address1?: string | null, address2?: string | null, zipCode?: string | null, city?: string | null, countryOfResidence?: string | null, firstName2?: string | null, lastName2?: string | null, email2?: string | null, phone2?: string | null, notifications: { __typename?: 'UserNotifications', hasEmailNotif4h: boolean, hasEmailNotif24h: boolean, hasEmailNotifOuverture: boolean } } };

export type QuitGroupMutationVariables = Exact<{
  groupId: Scalars['Int'];
}>;


export type QuitGroupMutation = { __typename?: 'Mutation', quitGroup: { __typename?: 'UserGroup', userId: number, groupId: number } };

export type QuitGroupByControlKeyMutationVariables = Exact<{
  userId: Scalars['Int'];
  groupId: Scalars['Int'];
  controlKey: Scalars['String'];
}>;


export type QuitGroupByControlKeyMutation = { __typename?: 'Mutation', quitGroupByControlKey: { __typename?: 'UserGroup', userId: number, groupId: number } };

export type CreateVendorMutationVariables = Exact<{
  groupId: Scalars['Int'];
  input: CreateVendorInput;
}>;


export type CreateVendorMutation = { __typename?: 'Mutation', createVendor: { __typename?: 'CreateVendorResult', vendorId?: number | null, addressProblem?: VendorAddressProblem | null, duplicate?: { __typename?: 'VendorDuplicate', field: VendorDuplicateField, vendor: { __typename?: 'VendorSearchResult', id: number, name: string, city: string, zipCode: string, disabled?: VendorDisabledReason | null } } | null } };

export type GetClaimableVendorsQueryVariables = Exact<{ [key: string]: never; }>;


export type GetClaimableVendorsQuery = { __typename?: 'Query', getClaimableVendors: Array<{ __typename?: 'Vendor', id: number, name: string, email?: string | null, phone?: string | null, city: string, zipCode?: string | null, companyNumber?: string | null, image?: string | null, disabled?: VendorDisabledReason | null, activeCatalogs: Array<{ __typename?: 'Catalog', id: number, name: string, startDate: any, endDate: any, subscriptionsCount: number, group: { __typename?: 'Group', id: number, name: string } }>, allCatalogs: Array<{ __typename?: 'Catalog', id: number, name: string, startDate: any, endDate: any, subscriptionsCount: number, group: { __typename?: 'Group', id: number, name: string } }> }> };

export type GetVendorsByUserIdQueryVariables = Exact<{
  userId: Scalars['Int'];
}>;


export type GetVendorsByUserIdQuery = { __typename?: 'Query', getVendorsByUserId: Array<{ __typename?: 'Vendor', id: number, name: string, email?: string | null, phone?: string | null, city: string, zipCode?: string | null, companyNumber?: string | null, image?: string | null, disabled?: VendorDisabledReason | null, activeCatalogs: Array<{ __typename?: 'Catalog', id: number, name: string, startDate: any, endDate: any, subscriptionsCount: number, group: { __typename?: 'Group', id: number, name: string } }> }> };

export type GetDefaultVendorByUserIdQueryVariables = Exact<{
  userId: Scalars['Int'];
}>;


export type GetDefaultVendorByUserIdQuery = { __typename?: 'Query', getDefaultVendorByUserId: { __typename?: 'Vendor', id: number, name: string, email?: string | null, phone?: string | null, city: string, zipCode?: string | null, companyNumber?: string | null, image?: string | null, disabled?: VendorDisabledReason | null, activeCatalogs: Array<{ __typename?: 'Catalog', id: number, name: string, startDate: any, endDate: any, subscriptionsCount: number, group: { __typename?: 'Group', id: number, name: string } }> } };

export type HasVendorsByUserIdQueryVariables = Exact<{
  userId: Scalars['Int'];
}>;


export type HasVendorsByUserIdQuery = { __typename?: 'Query', hasVendorsByUserId: boolean };

export type GetNextVendorDistributionsQueryVariables = Exact<{
  vendorId: Scalars['Int'];
}>;


export type GetNextVendorDistributionsQuery = { __typename?: 'Query', vendor: { __typename?: 'Vendor', id: number, nextDistributions: Array<{ __typename?: 'VendorDistributions', group: { __typename?: 'Group', id: number, name: string }, distributions: Array<{ __typename?: 'Distribution', id: number, date: any, orderEndDate: any, orderStartDate: any, end: any, catalog: { __typename?: 'Catalog', id: number, name: string, group: { __typename?: 'Group', id: number } }, place: { __typename?: 'Place', id: number, name: string, address1?: string | null, city: string, zipCode: string, lng?: number | null, lat?: number | null }, userOrders: Array<{ __typename?: 'UserOrder', id: number, quantity: number, productPrice: number, userId: number, distributionId: number, subscriptionId?: number | null, product: { __typename?: 'Product', id: number, name: string, qt: number, unitType: number, bulk: boolean, variablePrice: boolean } }>, multiDistrib: { __typename?: 'MultiDistrib', id: number, distribStartDate: any, distribEndDate: any } }> }> } };

export type GetVendorDistributionsCsvQueryVariables = Exact<{
  vendorId: Scalars['Int'];
  fromDate?: InputMaybe<Scalars['DateTime']>;
}>;


export type GetVendorDistributionsCsvQuery = { __typename?: 'Query', vendor: { __typename?: 'Vendor', id: number, allCatalogs: Array<{ __typename?: 'Catalog', id: number, name: string, group: { __typename?: 'Group', id: number, name: string }, products: Array<{ __typename?: 'Product', id: number, name: string, active: boolean }> }>, allDistributions: Array<{ __typename?: 'VendorDistributions', group: { __typename?: 'Group', id: number }, distributions: Array<{ __typename?: 'Distribution', id: number, date: any, catalog: { __typename?: 'Catalog', id: number }, userOrders: Array<{ __typename?: 'UserOrder', quantity: number, product: { __typename?: 'Product', id: number } }> }> }> } };

export type RequestVendorClaimMutationVariables = Exact<{
  vendorId: Scalars['Int'];
}>;


export type RequestVendorClaimMutation = { __typename?: 'Mutation', requestVendorClaim: boolean };

export type ClaimVendorMutationVariables = Exact<{
  vendorId: Scalars['Int'];
  claimKey: Scalars['String'];
}>;


export type ClaimVendorMutation = { __typename?: 'Mutation', claimVendor: number };

export type ConsolidateVendorsMutationVariables = Exact<{
  vendorId: Scalars['Int'];
}>;


export type ConsolidateVendorsMutation = { __typename?: 'Mutation', consolidateVendors: boolean };

export type GetVendorProfessionsQueryVariables = Exact<{ [key: string]: never; }>;


export type GetVendorProfessionsQuery = { __typename?: 'Query', getVendorProfessions: Array<{ __typename?: 'VendorProfession', id: number, name: string }> };

export type UpdateVendorMutationVariables = Exact<{
  vendorId: Scalars['Int'];
  name: Scalars['String'];
  email: Scalars['String'];
  showEmail?: InputMaybe<Scalars['Boolean']>;
  city: Scalars['String'];
  zipCode: Scalars['String'];
  address1?: InputMaybe<Scalars['String']>;
  address2?: InputMaybe<Scalars['String']>;
  phone?: InputMaybe<Scalars['String']>;
  showPhone?: InputMaybe<Scalars['Boolean']>;
  linkText?: InputMaybe<Scalars['String']>;
  linkUrl?: InputMaybe<Scalars['String']>;
  country?: InputMaybe<Scalars['String']>;
  longDesc?: InputMaybe<Scalars['String']>;
  companyNumber: Scalars['String'];
  profession?: InputMaybe<Scalars['Int']>;
  production2?: InputMaybe<Scalars['Int']>;
  production3?: InputMaybe<Scalars['Int']>;
  peopleName?: InputMaybe<Scalars['String']>;
  lat?: InputMaybe<Scalars['Float']>;
  lng?: InputMaybe<Scalars['Float']>;
}>;


export type UpdateVendorMutation = { __typename?: 'Mutation', updateVendor: { __typename?: 'Vendor', id: number, name: string, email?: string | null, city: string, address1?: string | null, address2?: string | null, zipCode?: string | null, showEmail: boolean, phone?: string | null, showPhone: boolean, companyNumber?: string | null, linkText?: string | null, linkUrl?: string | null, country?: string | null, longDesc?: string | null, profession?: number | null, production2?: number | null, production3?: number | null, peopleName?: string | null, lat?: number | null, lng?: number | null } };

export type SearchVendorsQueryVariables = Exact<{
  groupId: Scalars['Int'];
  search?: InputMaybe<Scalars['String']>;
  profession?: InputMaybe<Scalars['Int']>;
}>;


export type SearchVendorsQuery = { __typename?: 'Query', searchVendors: Array<{ __typename?: 'VendorSearchResult', id: number, name: string, city: string, zipCode: string, image?: string | null, disabled?: VendorDisabledReason | null }> };

export const UserFragmentDoc = gql`
    fragment User on User {
  id
  email
  firstName
  lastName
  address1
  address2
  zipCode
  city
  nationality
  countryOfResidence
  birthDate
  email2
  firstName2
  lastName2
  phone
  phone2
}
    `;
export const CatalogDistributionsFragmentDoc = gql`
    fragment CatalogDistributions on CatalogDistributions {
  catalogId
  vendorName
  isClassic
  hasCommittedDates
  catalogMinOrdersTotal
  hasSubscriptions
  alternatingSubscriptionsCount
  contact {
    name
    email
  }
  distributions {
    multiDistribId
    distributionId
    start
    end
    placeName
    ordersCount
    lock
  }
}
    `;
export const CatalogFormFieldsFragmentDoc = gql`
    fragment CatalogFormFields on CatalogForm {
  id
  name
  type
  vendorName
  vendorCity
  contactId
  startDate
  endDate
  firstDistribId
  description
  usersCanOrder
  stockManagement
  displayPricesOnGroupPage
  notifyVendorOnOrderEnd
  notifyContactOnOrderEnd
  contractPdfEnabled
  orderStartDaysBeforeDistrib
  orderEndHoursBeforeDistrib
  distribMinOrdersTotal
  catalogMinOrdersTotal
  paymentsClosed
  firstDistributionDay
  lastDistributionDay
  members {
    id
    firstName
    lastName
    firstName2
    lastName2
  }
  multiDistribs {
    id
    day
    date
    isParticipating
    orderStartDate
    orderEndDate
    defaultOrderStartDate
    defaultOrderEndDate
  }
}
    `;
export const PlaceFragmentDoc = gql`
    fragment Place on Place {
  id
  name
  lat
  lng
  address1
  address2
  zipCode
  city
}
    `;
export const GroupPlaceFragmentDoc = gql`
    fragment GroupPlace on GroupPlace {
  id
  name
  address1
  address2
  zipCode
  city
  country
  lat
  lng
  isDeletable
  distributionsCount
  upcomingDistributionsCount
}
    `;
export const MyContractFieldsFragmentDoc = gql`
    fragment MyContractFields on MyContract {
  id
  catalogId
  catalogName
  vendorName
  vendorImage
  isConstantOrders
  contractPdfEnabled
  canManagePayments
  startDate
  endDate
  isHolder
  isSplit
  user {
    firstName
    lastName
  }
  user2 {
    firstName
    lastName
  }
  balance
  paymentsClosed
  canMoveAbsences
}
    `;
export const ControlKeyUserInfosFragmentDoc = gql`
    fragment ControlKeyUserInfos on ControlKeyUser {
  id
  firstName
  lastName
  firstName2
  lastName2
  email
  email2
  notifications {
    hasEmailNotif4h
    hasEmailNotif24h
    hasEmailNotifOuverture
  }
}
    `;
export const BaseUserFragmentDoc = gql`
    fragment BaseUser on User {
  id
  firstName
  lastName
  email
}
    `;
export const ContactUserFragmentDoc = gql`
    fragment ContactUser on User {
  phone
  address1
  address2
  zipCode
  city
  countryOfResidence
}
    `;
export const PartnerUserFragmentDoc = gql`
    fragment PartnerUser on User {
  firstName2
  lastName2
  email2
  phone2
}
    `;
export const NotificationsUserFragmentDoc = gql`
    fragment NotificationsUser on User {
  notifications {
    hasEmailNotif4h
    hasEmailNotif24h
    hasEmailNotifOuverture
  }
}
    `;
export const LocateAddressDocument = gql`
    query LocateAddress($address: PlaceAddressInput!) {
  locateAddress(address: $address) {
    location
    lat
    lng
  }
}
    `;

/**
 * __useLocateAddressQuery__
 *
 * To run a query within a React component, call `useLocateAddressQuery` and pass it any options that fit your needs.
 * When your component renders, `useLocateAddressQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useLocateAddressQuery({
 *   variables: {
 *      address: // value for 'address'
 *   },
 * });
 */
export function useLocateAddressQuery(baseOptions: ApolloReactHooks.QueryHookOptions<LocateAddressQuery, LocateAddressQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<LocateAddressQuery, LocateAddressQueryVariables>(LocateAddressDocument, options);
      }
export function useLocateAddressLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<LocateAddressQuery, LocateAddressQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<LocateAddressQuery, LocateAddressQueryVariables>(LocateAddressDocument, options);
        }
export type LocateAddressQueryHookResult = ReturnType<typeof useLocateAddressQuery>;
export type LocateAddressLazyQueryHookResult = ReturnType<typeof useLocateAddressLazyQuery>;
export type LocateAddressQueryResult = Apollo.QueryResult<LocateAddressQuery, LocateAddressQueryVariables>;
export const LoginDocument = gql`
    mutation Login($input: LoginInput!) {
  login(input: $input) {
    id
  }
}
    `;
export type LoginMutationFn = Apollo.MutationFunction<LoginMutation, LoginMutationVariables>;

/**
 * __useLoginMutation__
 *
 * To run a mutation, you first call `useLoginMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useLoginMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [loginMutation, { data, loading, error }] = useLoginMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useLoginMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<LoginMutation, LoginMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<LoginMutation, LoginMutationVariables>(LoginDocument, options);
      }
export type LoginMutationHookResult = ReturnType<typeof useLoginMutation>;
export type LoginMutationResult = Apollo.MutationResult<LoginMutation>;
export type LoginMutationOptions = Apollo.BaseMutationOptions<LoginMutation, LoginMutationVariables>;
export const LogoutDocument = gql`
    mutation Logout {
  logout
}
    `;
export type LogoutMutationFn = Apollo.MutationFunction<LogoutMutation, LogoutMutationVariables>;

/**
 * __useLogoutMutation__
 *
 * To run a mutation, you first call `useLogoutMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useLogoutMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [logoutMutation, { data, loading, error }] = useLogoutMutation({
 *   variables: {
 *   },
 * });
 */
export function useLogoutMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<LogoutMutation, LogoutMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<LogoutMutation, LogoutMutationVariables>(LogoutDocument, options);
      }
export type LogoutMutationHookResult = ReturnType<typeof useLogoutMutation>;
export type LogoutMutationResult = Apollo.MutationResult<LogoutMutation>;
export type LogoutMutationOptions = Apollo.BaseMutationOptions<LogoutMutation, LogoutMutationVariables>;
export const RegisterDocument = gql`
    mutation Register($input: RegisterInput!) {
  register(input: $input) {
    id
  }
}
    `;
export type RegisterMutationFn = Apollo.MutationFunction<RegisterMutation, RegisterMutationVariables>;

/**
 * __useRegisterMutation__
 *
 * To run a mutation, you first call `useRegisterMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useRegisterMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [registerMutation, { data, loading, error }] = useRegisterMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useRegisterMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<RegisterMutation, RegisterMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<RegisterMutation, RegisterMutationVariables>(RegisterDocument, options);
      }
export type RegisterMutationHookResult = ReturnType<typeof useRegisterMutation>;
export type RegisterMutationResult = Apollo.MutationResult<RegisterMutation>;
export type RegisterMutationOptions = Apollo.BaseMutationOptions<RegisterMutation, RegisterMutationVariables>;
export const RecordBadLoginDocument = gql`
    mutation RecordBadLogin {
  recordBadLogin
}
    `;
export type RecordBadLoginMutationFn = Apollo.MutationFunction<RecordBadLoginMutation, RecordBadLoginMutationVariables>;

/**
 * __useRecordBadLoginMutation__
 *
 * To run a mutation, you first call `useRecordBadLoginMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useRecordBadLoginMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [recordBadLoginMutation, { data, loading, error }] = useRecordBadLoginMutation({
 *   variables: {
 *   },
 * });
 */
export function useRecordBadLoginMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<RecordBadLoginMutation, RecordBadLoginMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<RecordBadLoginMutation, RecordBadLoginMutationVariables>(RecordBadLoginDocument, options);
      }
export type RecordBadLoginMutationHookResult = ReturnType<typeof useRecordBadLoginMutation>;
export type RecordBadLoginMutationResult = Apollo.MutationResult<RecordBadLoginMutation>;
export type RecordBadLoginMutationOptions = Apollo.BaseMutationOptions<RecordBadLoginMutation, RecordBadLoginMutationVariables>;
export const LoginAsDocument = gql`
    mutation LoginAs($userId: Int!, $groupId: Int) {
  loginAs(userId: $userId, groupId: $groupId) {
    id
  }
}
    `;
export type LoginAsMutationFn = Apollo.MutationFunction<LoginAsMutation, LoginAsMutationVariables>;

/**
 * __useLoginAsMutation__
 *
 * To run a mutation, you first call `useLoginAsMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useLoginAsMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [loginAsMutation, { data, loading, error }] = useLoginAsMutation({
 *   variables: {
 *      userId: // value for 'userId'
 *      groupId: // value for 'groupId'
 *   },
 * });
 */
export function useLoginAsMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<LoginAsMutation, LoginAsMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<LoginAsMutation, LoginAsMutationVariables>(LoginAsDocument, options);
      }
export type LoginAsMutationHookResult = ReturnType<typeof useLoginAsMutation>;
export type LoginAsMutationResult = Apollo.MutationResult<LoginAsMutation>;
export type LoginAsMutationOptions = Apollo.BaseMutationOptions<LoginAsMutation, LoginAsMutationVariables>;
export const CreateDocumentDocument = gql`
    mutation createDocument($entityType: String!, $entityId: Int!, $base64EncodedFile: String!, $fileName: String!, $name: String, $visibility: String!) {
  createDocument(
    entityType: $entityType
    entityId: $entityId
    base64EncodedFile: $base64EncodedFile
    fileName: $fileName
    name: $name
    visibility: $visibility
  ) {
    id
    entityType
    entityId
    documentType
    fileId
    visibility
    url
    name
  }
}
    `;
export type CreateDocumentMutationFn = Apollo.MutationFunction<CreateDocumentMutation, CreateDocumentMutationVariables>;

/**
 * __useCreateDocumentMutation__
 *
 * To run a mutation, you first call `useCreateDocumentMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateDocumentMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createDocumentMutation, { data, loading, error }] = useCreateDocumentMutation({
 *   variables: {
 *      entityType: // value for 'entityType'
 *      entityId: // value for 'entityId'
 *      base64EncodedFile: // value for 'base64EncodedFile'
 *      fileName: // value for 'fileName'
 *      name: // value for 'name'
 *      visibility: // value for 'visibility'
 *   },
 * });
 */
export function useCreateDocumentMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<CreateDocumentMutation, CreateDocumentMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<CreateDocumentMutation, CreateDocumentMutationVariables>(CreateDocumentDocument, options);
      }
export type CreateDocumentMutationHookResult = ReturnType<typeof useCreateDocumentMutation>;
export type CreateDocumentMutationResult = Apollo.MutationResult<CreateDocumentMutation>;
export type CreateDocumentMutationOptions = Apollo.BaseMutationOptions<CreateDocumentMutation, CreateDocumentMutationVariables>;
export const DeleteDocumentDocument = gql`
    mutation deleteDocument($id: Int!) {
  deleteDocument(id: $id)
}
    `;
export type DeleteDocumentMutationFn = Apollo.MutationFunction<DeleteDocumentMutation, DeleteDocumentMutationVariables>;

/**
 * __useDeleteDocumentMutation__
 *
 * To run a mutation, you first call `useDeleteDocumentMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useDeleteDocumentMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [deleteDocumentMutation, { data, loading, error }] = useDeleteDocumentMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useDeleteDocumentMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<DeleteDocumentMutation, DeleteDocumentMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<DeleteDocumentMutation, DeleteDocumentMutationVariables>(DeleteDocumentDocument, options);
      }
export type DeleteDocumentMutationHookResult = ReturnType<typeof useDeleteDocumentMutation>;
export type DeleteDocumentMutationResult = Apollo.MutationResult<DeleteDocumentMutation>;
export type DeleteDocumentMutationOptions = Apollo.BaseMutationOptions<DeleteDocumentMutation, DeleteDocumentMutationVariables>;
export const MeDocument = gql`
    query Me {
  me {
    ...User
  }
}
    ${UserFragmentDoc}`;

/**
 * __useMeQuery__
 *
 * To run a query within a React component, call `useMeQuery` and pass it any options that fit your needs.
 * When your component renders, `useMeQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useMeQuery({
 *   variables: {
 *   },
 * });
 */
export function useMeQuery(baseOptions?: ApolloReactHooks.QueryHookOptions<MeQuery, MeQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<MeQuery, MeQueryVariables>(MeDocument, options);
      }
export function useMeLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<MeQuery, MeQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<MeQuery, MeQueryVariables>(MeDocument, options);
        }
export type MeQueryHookResult = ReturnType<typeof useMeQuery>;
export type MeLazyQueryHookResult = ReturnType<typeof useMeLazyQuery>;
export type MeQueryResult = Apollo.QueryResult<MeQuery, MeQueryVariables>;
export const GroupPreviewDocument = gql`
    query GroupPreview($id: Int!) {
  groupPreview(id: $id) {
    id
    name
  }
}
    `;

/**
 * __useGroupPreviewQuery__
 *
 * To run a query within a React component, call `useGroupPreviewQuery` and pass it any options that fit your needs.
 * When your component renders, `useGroupPreviewQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGroupPreviewQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useGroupPreviewQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GroupPreviewQuery, GroupPreviewQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GroupPreviewQuery, GroupPreviewQueryVariables>(GroupPreviewDocument, options);
      }
export function useGroupPreviewLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GroupPreviewQuery, GroupPreviewQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GroupPreviewQuery, GroupPreviewQueryVariables>(GroupPreviewDocument, options);
        }
export type GroupPreviewQueryHookResult = ReturnType<typeof useGroupPreviewQuery>;
export type GroupPreviewLazyQueryHookResult = ReturnType<typeof useGroupPreviewLazyQuery>;
export type GroupPreviewQueryResult = Apollo.QueryResult<GroupPreviewQuery, GroupPreviewQueryVariables>;
export const PlaceDocument = gql`
    query place($id: Int!) {
  place(id: $id) {
    id
    name
    address1
    address2
    city
    zipCode
    lat
    lng
  }
}
    `;

/**
 * __usePlaceQuery__
 *
 * To run a query within a React component, call `usePlaceQuery` and pass it any options that fit your needs.
 * When your component renders, `usePlaceQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = usePlaceQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function usePlaceQuery(baseOptions: ApolloReactHooks.QueryHookOptions<PlaceQuery, PlaceQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<PlaceQuery, PlaceQueryVariables>(PlaceDocument, options);
      }
export function usePlaceLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<PlaceQuery, PlaceQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<PlaceQuery, PlaceQueryVariables>(PlaceDocument, options);
        }
export type PlaceQueryHookResult = ReturnType<typeof usePlaceQuery>;
export type PlaceLazyQueryHookResult = ReturnType<typeof usePlaceLazyQuery>;
export type PlaceQueryResult = Apollo.QueryResult<PlaceQuery, PlaceQueryVariables>;
export const IsGroupAdminDocument = gql`
    query isGroupAdmin($groupId: Int!) {
  isGroupAdmin(groupId: $groupId)
}
    `;

/**
 * __useIsGroupAdminQuery__
 *
 * To run a query within a React component, call `useIsGroupAdminQuery` and pass it any options that fit your needs.
 * When your component renders, `useIsGroupAdminQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useIsGroupAdminQuery({
 *   variables: {
 *      groupId: // value for 'groupId'
 *   },
 * });
 */
export function useIsGroupAdminQuery(baseOptions: ApolloReactHooks.QueryHookOptions<IsGroupAdminQuery, IsGroupAdminQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<IsGroupAdminQuery, IsGroupAdminQueryVariables>(IsGroupAdminDocument, options);
      }
export function useIsGroupAdminLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<IsGroupAdminQuery, IsGroupAdminQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<IsGroupAdminQuery, IsGroupAdminQueryVariables>(IsGroupAdminDocument, options);
        }
export type IsGroupAdminQueryHookResult = ReturnType<typeof useIsGroupAdminQuery>;
export type IsGroupAdminLazyQueryHookResult = ReturnType<typeof useIsGroupAdminLazyQuery>;
export type IsGroupAdminQueryResult = Apollo.QueryResult<IsGroupAdminQuery, IsGroupAdminQueryVariables>;
export const VendorDocument = gql`
    query Vendor($id: Int!) {
  vendor(id: $id) {
    id
    name
    email
    showEmail
    city
    address1
    address2
    zipCode
    phone
    showPhone
    linkText
    desc
    linkUrl
    country
    longDesc
    companyNumber
    profession
    production2
    production3
    peopleName
    lat
    lng
    image
  }
}
    `;

/**
 * __useVendorQuery__
 *
 * To run a query within a React component, call `useVendorQuery` and pass it any options that fit your needs.
 * When your component renders, `useVendorQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useVendorQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useVendorQuery(baseOptions: ApolloReactHooks.QueryHookOptions<VendorQuery, VendorQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<VendorQuery, VendorQueryVariables>(VendorDocument, options);
      }
export function useVendorLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<VendorQuery, VendorQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<VendorQuery, VendorQueryVariables>(VendorDocument, options);
        }
export type VendorQueryHookResult = ReturnType<typeof useVendorQuery>;
export type VendorLazyQueryHookResult = ReturnType<typeof useVendorLazyQuery>;
export type VendorQueryResult = Apollo.QueryResult<VendorQuery, VendorQueryVariables>;
export const VendorActiveCatalogsDocument = gql`
    query vendorActiveCatalogs($vendorId: Int!) {
  vendor(id: $vendorId) {
    id
    activeCatalogs {
      id
      name
      type
      startDate
      endDate
      groupId
      vendor {
        id
      }
      subscriptionsCount
      group {
        id
        name
      }
    }
  }
}
    `;

/**
 * __useVendorActiveCatalogsQuery__
 *
 * To run a query within a React component, call `useVendorActiveCatalogsQuery` and pass it any options that fit your needs.
 * When your component renders, `useVendorActiveCatalogsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useVendorActiveCatalogsQuery({
 *   variables: {
 *      vendorId: // value for 'vendorId'
 *   },
 * });
 */
export function useVendorActiveCatalogsQuery(baseOptions: ApolloReactHooks.QueryHookOptions<VendorActiveCatalogsQuery, VendorActiveCatalogsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<VendorActiveCatalogsQuery, VendorActiveCatalogsQueryVariables>(VendorActiveCatalogsDocument, options);
      }
export function useVendorActiveCatalogsLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<VendorActiveCatalogsQuery, VendorActiveCatalogsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<VendorActiveCatalogsQuery, VendorActiveCatalogsQueryVariables>(VendorActiveCatalogsDocument, options);
        }
export type VendorActiveCatalogsQueryHookResult = ReturnType<typeof useVendorActiveCatalogsQuery>;
export type VendorActiveCatalogsLazyQueryHookResult = ReturnType<typeof useVendorActiveCatalogsLazyQuery>;
export type VendorActiveCatalogsQueryResult = Apollo.QueryResult<VendorActiveCatalogsQuery, VendorActiveCatalogsQueryVariables>;
export const VendorCatalogsDocument = gql`
    query vendorCatalogs($vendorId: Int!) {
  vendor(id: $vendorId) {
    id
    activeCatalogs {
      id
      name
      type
      startDate
      endDate
      subscriptionsCount
      vendor {
        id
      }
      group {
        id
        name
      }
    }
    allCatalogs {
      id
      name
      type
      startDate
      endDate
      subscriptionsCount
      vendor {
        id
      }
      group {
        id
        name
      }
    }
  }
}
    `;

/**
 * __useVendorCatalogsQuery__
 *
 * To run a query within a React component, call `useVendorCatalogsQuery` and pass it any options that fit your needs.
 * When your component renders, `useVendorCatalogsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useVendorCatalogsQuery({
 *   variables: {
 *      vendorId: // value for 'vendorId'
 *   },
 * });
 */
export function useVendorCatalogsQuery(baseOptions: ApolloReactHooks.QueryHookOptions<VendorCatalogsQuery, VendorCatalogsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<VendorCatalogsQuery, VendorCatalogsQueryVariables>(VendorCatalogsDocument, options);
      }
export function useVendorCatalogsLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<VendorCatalogsQuery, VendorCatalogsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<VendorCatalogsQuery, VendorCatalogsQueryVariables>(VendorCatalogsDocument, options);
        }
export type VendorCatalogsQueryHookResult = ReturnType<typeof useVendorCatalogsQuery>;
export type VendorCatalogsLazyQueryHookResult = ReturnType<typeof useVendorCatalogsLazyQuery>;
export type VendorCatalogsQueryResult = Apollo.QueryResult<VendorCatalogsQuery, VendorCatalogsQueryVariables>;
export const VendorDocumentsDocument = gql`
    query vendorDocuments($vendorId: Int!) {
  vendor(id: $vendorId) {
    id
    documents {
      id
      documentType
      visibility
      name
      url
    }
    activeCatalogs {
      id
      name
      group {
        id
        name
      }
      documents {
        id
        documentType
        visibility
        name
        url
      }
    }
  }
}
    `;

/**
 * __useVendorDocumentsQuery__
 *
 * To run a query within a React component, call `useVendorDocumentsQuery` and pass it any options that fit your needs.
 * When your component renders, `useVendorDocumentsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useVendorDocumentsQuery({
 *   variables: {
 *      vendorId: // value for 'vendorId'
 *   },
 * });
 */
export function useVendorDocumentsQuery(baseOptions: ApolloReactHooks.QueryHookOptions<VendorDocumentsQuery, VendorDocumentsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<VendorDocumentsQuery, VendorDocumentsQueryVariables>(VendorDocumentsDocument, options);
      }
export function useVendorDocumentsLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<VendorDocumentsQuery, VendorDocumentsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<VendorDocumentsQuery, VendorDocumentsQueryVariables>(VendorDocumentsDocument, options);
        }
export type VendorDocumentsQueryHookResult = ReturnType<typeof useVendorDocumentsQuery>;
export type VendorDocumentsLazyQueryHookResult = ReturnType<typeof useVendorDocumentsLazyQuery>;
export type VendorDocumentsQueryResult = Apollo.QueryResult<VendorDocumentsQuery, VendorDocumentsQueryVariables>;
export const VendorImagesDocument = gql`
    query vendorImages($vendorId: Int!) {
  vendor(id: $vendorId) {
    id
    media {
      id
      name
      url
    }
  }
}
    `;

/**
 * __useVendorImagesQuery__
 *
 * To run a query within a React component, call `useVendorImagesQuery` and pass it any options that fit your needs.
 * When your component renders, `useVendorImagesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useVendorImagesQuery({
 *   variables: {
 *      vendorId: // value for 'vendorId'
 *   },
 * });
 */
export function useVendorImagesQuery(baseOptions: ApolloReactHooks.QueryHookOptions<VendorImagesQuery, VendorImagesQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<VendorImagesQuery, VendorImagesQueryVariables>(VendorImagesDocument, options);
      }
export function useVendorImagesLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<VendorImagesQuery, VendorImagesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<VendorImagesQuery, VendorImagesQueryVariables>(VendorImagesDocument, options);
        }
export type VendorImagesQueryHookResult = ReturnType<typeof useVendorImagesQuery>;
export type VendorImagesLazyQueryHookResult = ReturnType<typeof useVendorImagesLazyQuery>;
export type VendorImagesQueryResult = Apollo.QueryResult<VendorImagesQuery, VendorImagesQueryVariables>;
export const VendorProductsSampleDocument = gql`
    query vendorProductsSample($vendorId: Int!) {
  vendorProductsSample(vendorId: $vendorId) {
    id
    name
    desc
    organic
    bulk
    variablePrice
    image
    price
    currency
    qt
    unitType
  }
}
    `;

/**
 * __useVendorProductsSampleQuery__
 *
 * To run a query within a React component, call `useVendorProductsSampleQuery` and pass it any options that fit your needs.
 * When your component renders, `useVendorProductsSampleQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useVendorProductsSampleQuery({
 *   variables: {
 *      vendorId: // value for 'vendorId'
 *   },
 * });
 */
export function useVendorProductsSampleQuery(baseOptions: ApolloReactHooks.QueryHookOptions<VendorProductsSampleQuery, VendorProductsSampleQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<VendorProductsSampleQuery, VendorProductsSampleQueryVariables>(VendorProductsSampleDocument, options);
      }
export function useVendorProductsSampleLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<VendorProductsSampleQuery, VendorProductsSampleQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<VendorProductsSampleQuery, VendorProductsSampleQueryVariables>(VendorProductsSampleDocument, options);
        }
export type VendorProductsSampleQueryHookResult = ReturnType<typeof useVendorProductsSampleQuery>;
export type VendorProductsSampleLazyQueryHookResult = ReturnType<typeof useVendorProductsSampleLazyQuery>;
export type VendorProductsSampleQueryResult = Apollo.QueryResult<VendorProductsSampleQuery, VendorProductsSampleQueryVariables>;
export const InitVendorPageDocument = gql`
    query InitVendorPage($vendorId: Int!) {
  vendor(id: $vendorId) {
    id
    name
    nextDistributions {
      group {
        id
        name
      }
      distributions {
        id
        date
        catalogId
        catalog {
          id
          name
        }
        orderEndDate
        orderStartDate
        place {
          id
          name
          address1
          city
          zipCode
          lng
          lat
        }
        multiDistrib {
          id
          distribStartDate
          distribEndDate
        }
        end
      }
    }
  }
}
    `;

/**
 * __useInitVendorPageQuery__
 *
 * To run a query within a React component, call `useInitVendorPageQuery` and pass it any options that fit your needs.
 * When your component renders, `useInitVendorPageQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useInitVendorPageQuery({
 *   variables: {
 *      vendorId: // value for 'vendorId'
 *   },
 * });
 */
export function useInitVendorPageQuery(baseOptions: ApolloReactHooks.QueryHookOptions<InitVendorPageQuery, InitVendorPageQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<InitVendorPageQuery, InitVendorPageQueryVariables>(InitVendorPageDocument, options);
      }
export function useInitVendorPageLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<InitVendorPageQuery, InitVendorPageQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<InitVendorPageQuery, InitVendorPageQueryVariables>(InitVendorPageDocument, options);
        }
export type InitVendorPageQueryHookResult = ReturnType<typeof useInitVendorPageQuery>;
export type InitVendorPageLazyQueryHookResult = ReturnType<typeof useInitVendorPageLazyQuery>;
export type InitVendorPageQueryResult = Apollo.QueryResult<InitVendorPageQuery, InitVendorPageQueryVariables>;
export const CatalogDistributionsDocument = gql`
    query CatalogDistributions($catalogId: Int!) {
  catalogDistributions(catalogId: $catalogId) {
    ...CatalogDistributions
  }
}
    ${CatalogDistributionsFragmentDoc}`;

/**
 * __useCatalogDistributionsQuery__
 *
 * To run a query within a React component, call `useCatalogDistributionsQuery` and pass it any options that fit your needs.
 * When your component renders, `useCatalogDistributionsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCatalogDistributionsQuery({
 *   variables: {
 *      catalogId: // value for 'catalogId'
 *   },
 * });
 */
export function useCatalogDistributionsQuery(baseOptions: ApolloReactHooks.QueryHookOptions<CatalogDistributionsQuery, CatalogDistributionsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<CatalogDistributionsQuery, CatalogDistributionsQueryVariables>(CatalogDistributionsDocument, options);
      }
export function useCatalogDistributionsLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<CatalogDistributionsQuery, CatalogDistributionsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<CatalogDistributionsQuery, CatalogDistributionsQueryVariables>(CatalogDistributionsDocument, options);
        }
export type CatalogDistributionsQueryHookResult = ReturnType<typeof useCatalogDistributionsQuery>;
export type CatalogDistributionsLazyQueryHookResult = ReturnType<typeof useCatalogDistributionsLazyQuery>;
export type CatalogDistributionsQueryResult = Apollo.QueryResult<CatalogDistributionsQuery, CatalogDistributionsQueryVariables>;
export const UpdateCatalogDistributionsDocument = gql`
    mutation UpdateCatalogDistributions($catalogId: Int!, $addedMultiDistribIds: [Int!]!, $removedMultiDistribIds: [Int!]!) {
  updateCatalogDistributions(
    catalogId: $catalogId
    addedMultiDistribIds: $addedMultiDistribIds
    removedMultiDistribIds: $removedMultiDistribIds
  ) {
    ...CatalogDistributions
  }
}
    ${CatalogDistributionsFragmentDoc}`;
export type UpdateCatalogDistributionsMutationFn = Apollo.MutationFunction<UpdateCatalogDistributionsMutation, UpdateCatalogDistributionsMutationVariables>;

/**
 * __useUpdateCatalogDistributionsMutation__
 *
 * To run a mutation, you first call `useUpdateCatalogDistributionsMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateCatalogDistributionsMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateCatalogDistributionsMutation, { data, loading, error }] = useUpdateCatalogDistributionsMutation({
 *   variables: {
 *      catalogId: // value for 'catalogId'
 *      addedMultiDistribIds: // value for 'addedMultiDistribIds'
 *      removedMultiDistribIds: // value for 'removedMultiDistribIds'
 *   },
 * });
 */
export function useUpdateCatalogDistributionsMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<UpdateCatalogDistributionsMutation, UpdateCatalogDistributionsMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<UpdateCatalogDistributionsMutation, UpdateCatalogDistributionsMutationVariables>(UpdateCatalogDistributionsDocument, options);
      }
export type UpdateCatalogDistributionsMutationHookResult = ReturnType<typeof useUpdateCatalogDistributionsMutation>;
export type UpdateCatalogDistributionsMutationResult = Apollo.MutationResult<UpdateCatalogDistributionsMutation>;
export type UpdateCatalogDistributionsMutationOptions = Apollo.BaseMutationOptions<UpdateCatalogDistributionsMutation, UpdateCatalogDistributionsMutationVariables>;
export const CatalogFormDocument = gql`
    query CatalogForm($catalogId: Int!) {
  catalogForm(catalogId: $catalogId) {
    ...CatalogFormFields
  }
}
    ${CatalogFormFieldsFragmentDoc}`;

/**
 * __useCatalogFormQuery__
 *
 * To run a query within a React component, call `useCatalogFormQuery` and pass it any options that fit your needs.
 * When your component renders, `useCatalogFormQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCatalogFormQuery({
 *   variables: {
 *      catalogId: // value for 'catalogId'
 *   },
 * });
 */
export function useCatalogFormQuery(baseOptions: ApolloReactHooks.QueryHookOptions<CatalogFormQuery, CatalogFormQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<CatalogFormQuery, CatalogFormQueryVariables>(CatalogFormDocument, options);
      }
export function useCatalogFormLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<CatalogFormQuery, CatalogFormQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<CatalogFormQuery, CatalogFormQueryVariables>(CatalogFormDocument, options);
        }
export type CatalogFormQueryHookResult = ReturnType<typeof useCatalogFormQuery>;
export type CatalogFormLazyQueryHookResult = ReturnType<typeof useCatalogFormLazyQuery>;
export type CatalogFormQueryResult = Apollo.QueryResult<CatalogFormQuery, CatalogFormQueryVariables>;
export const UpdateCatalogDocument = gql`
    mutation UpdateCatalog($catalogId: Int!, $input: UpdateCatalogInput!) {
  updateCatalog(catalogId: $catalogId, input: $input) {
    notices
    catalog {
      ...CatalogFormFields
    }
  }
}
    ${CatalogFormFieldsFragmentDoc}`;
export type UpdateCatalogMutationFn = Apollo.MutationFunction<UpdateCatalogMutation, UpdateCatalogMutationVariables>;

/**
 * __useUpdateCatalogMutation__
 *
 * To run a mutation, you first call `useUpdateCatalogMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateCatalogMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateCatalogMutation, { data, loading, error }] = useUpdateCatalogMutation({
 *   variables: {
 *      catalogId: // value for 'catalogId'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateCatalogMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<UpdateCatalogMutation, UpdateCatalogMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<UpdateCatalogMutation, UpdateCatalogMutationVariables>(UpdateCatalogDocument, options);
      }
export type UpdateCatalogMutationHookResult = ReturnType<typeof useUpdateCatalogMutation>;
export type UpdateCatalogMutationResult = Apollo.MutationResult<UpdateCatalogMutation>;
export type UpdateCatalogMutationOptions = Apollo.BaseMutationOptions<UpdateCatalogMutation, UpdateCatalogMutationVariables>;
export const NewCatalogFormDocument = gql`
    query NewCatalogForm($groupId: Int!, $vendorId: Int!, $type: CatalogType!) {
  newCatalogForm(groupId: $groupId, vendorId: $vendorId, type: $type) {
    ...CatalogFormFields
  }
}
    ${CatalogFormFieldsFragmentDoc}`;

/**
 * __useNewCatalogFormQuery__
 *
 * To run a query within a React component, call `useNewCatalogFormQuery` and pass it any options that fit your needs.
 * When your component renders, `useNewCatalogFormQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useNewCatalogFormQuery({
 *   variables: {
 *      groupId: // value for 'groupId'
 *      vendorId: // value for 'vendorId'
 *      type: // value for 'type'
 *   },
 * });
 */
export function useNewCatalogFormQuery(baseOptions: ApolloReactHooks.QueryHookOptions<NewCatalogFormQuery, NewCatalogFormQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<NewCatalogFormQuery, NewCatalogFormQueryVariables>(NewCatalogFormDocument, options);
      }
export function useNewCatalogFormLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<NewCatalogFormQuery, NewCatalogFormQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<NewCatalogFormQuery, NewCatalogFormQueryVariables>(NewCatalogFormDocument, options);
        }
export type NewCatalogFormQueryHookResult = ReturnType<typeof useNewCatalogFormQuery>;
export type NewCatalogFormLazyQueryHookResult = ReturnType<typeof useNewCatalogFormLazyQuery>;
export type NewCatalogFormQueryResult = Apollo.QueryResult<NewCatalogFormQuery, NewCatalogFormQueryVariables>;
export const CreateCatalogDocument = gql`
    mutation CreateCatalog($groupId: Int!, $input: CreateCatalogInput!) {
  createCatalog(groupId: $groupId, input: $input)
}
    `;
export type CreateCatalogMutationFn = Apollo.MutationFunction<CreateCatalogMutation, CreateCatalogMutationVariables>;

/**
 * __useCreateCatalogMutation__
 *
 * To run a mutation, you first call `useCreateCatalogMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateCatalogMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createCatalogMutation, { data, loading, error }] = useCreateCatalogMutation({
 *   variables: {
 *      groupId: // value for 'groupId'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateCatalogMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<CreateCatalogMutation, CreateCatalogMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<CreateCatalogMutation, CreateCatalogMutationVariables>(CreateCatalogDocument, options);
      }
export type CreateCatalogMutationHookResult = ReturnType<typeof useCreateCatalogMutation>;
export type CreateCatalogMutationResult = Apollo.MutationResult<CreateCatalogMutation>;
export type CreateCatalogMutationOptions = Apollo.BaseMutationOptions<CreateCatalogMutation, CreateCatalogMutationVariables>;
export const CatalogProductsCsvDocument = gql`
    query catalogProductsCsv($catalogId: Int!) {
  catalog(id: $catalogId) {
    id
    name
  }
  catalogProductsForExport(catalogId: $catalogId) {
    name
    price
    ref
    desc
    vat
    qt
    unitType
    organic
    bulk
    variablePrice
    active
    imagePath
  }
}
    `;

/**
 * __useCatalogProductsCsvQuery__
 *
 * To run a query within a React component, call `useCatalogProductsCsvQuery` and pass it any options that fit your needs.
 * When your component renders, `useCatalogProductsCsvQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCatalogProductsCsvQuery({
 *   variables: {
 *      catalogId: // value for 'catalogId'
 *   },
 * });
 */
export function useCatalogProductsCsvQuery(baseOptions: ApolloReactHooks.QueryHookOptions<CatalogProductsCsvQuery, CatalogProductsCsvQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<CatalogProductsCsvQuery, CatalogProductsCsvQueryVariables>(CatalogProductsCsvDocument, options);
      }
export function useCatalogProductsCsvLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<CatalogProductsCsvQuery, CatalogProductsCsvQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<CatalogProductsCsvQuery, CatalogProductsCsvQueryVariables>(CatalogProductsCsvDocument, options);
        }
export type CatalogProductsCsvQueryHookResult = ReturnType<typeof useCatalogProductsCsvQuery>;
export type CatalogProductsCsvLazyQueryHookResult = ReturnType<typeof useCatalogProductsCsvLazyQuery>;
export type CatalogProductsCsvQueryResult = Apollo.QueryResult<CatalogProductsCsvQuery, CatalogProductsCsvQueryVariables>;
export const ImportCatalogProductsDocument = gql`
    mutation importCatalogProducts($catalogId: Int!, $products: [ProductImportInput!]!) {
  importCatalogProducts(catalogId: $catalogId, products: $products) {
    importedCount
    warnings {
      index
      code
    }
  }
}
    `;
export type ImportCatalogProductsMutationFn = Apollo.MutationFunction<ImportCatalogProductsMutation, ImportCatalogProductsMutationVariables>;

/**
 * __useImportCatalogProductsMutation__
 *
 * To run a mutation, you first call `useImportCatalogProductsMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useImportCatalogProductsMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [importCatalogProductsMutation, { data, loading, error }] = useImportCatalogProductsMutation({
 *   variables: {
 *      catalogId: // value for 'catalogId'
 *      products: // value for 'products'
 *   },
 * });
 */
export function useImportCatalogProductsMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<ImportCatalogProductsMutation, ImportCatalogProductsMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<ImportCatalogProductsMutation, ImportCatalogProductsMutationVariables>(ImportCatalogProductsDocument, options);
      }
export type ImportCatalogProductsMutationHookResult = ReturnType<typeof useImportCatalogProductsMutation>;
export type ImportCatalogProductsMutationResult = Apollo.MutationResult<ImportCatalogProductsMutation>;
export type ImportCatalogProductsMutationOptions = Apollo.BaseMutationOptions<ImportCatalogProductsMutation, ImportCatalogProductsMutationVariables>;
export const CatalogStatsDocument = gql`
    query CatalogStats($catalogId: Int!) {
  catalogStats(catalogId: $catalogId) {
    catalogId
    catalogName
    isClassic
    ordersTotal
    distributedTotal
    membersCount
    subscriptionsCount
    products {
      productId
      name
      ref
      qt
      unitType
      isMeasured
      active
      quantity
      distributedQuantity
      ordersTotal
      subscriptionsCount
      distributionsCount
    }
    distributions {
      distributionId
      start
      isPast
      ordersCount
      ordersTotal
      absencesCount
    }
  }
}
    `;

/**
 * __useCatalogStatsQuery__
 *
 * To run a query within a React component, call `useCatalogStatsQuery` and pass it any options that fit your needs.
 * When your component renders, `useCatalogStatsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCatalogStatsQuery({
 *   variables: {
 *      catalogId: // value for 'catalogId'
 *   },
 * });
 */
export function useCatalogStatsQuery(baseOptions: ApolloReactHooks.QueryHookOptions<CatalogStatsQuery, CatalogStatsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<CatalogStatsQuery, CatalogStatsQueryVariables>(CatalogStatsDocument, options);
      }
export function useCatalogStatsLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<CatalogStatsQuery, CatalogStatsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<CatalogStatsQuery, CatalogStatsQueryVariables>(CatalogStatsDocument, options);
        }
export type CatalogStatsQueryHookResult = ReturnType<typeof useCatalogStatsQuery>;
export type CatalogStatsLazyQueryHookResult = ReturnType<typeof useCatalogStatsLazyQuery>;
export type CatalogStatsQueryResult = Apollo.QueryResult<CatalogStatsQuery, CatalogStatsQueryVariables>;
export const CatalogSummaryDocument = gql`
    query CatalogSummary($catalogId: Int!) {
  catalogSummary(catalogId: $catalogId) {
    catalogId
    isClassic
    startDate
    endDate
    isEnded
    distribMinOrdersTotal
    catalogMinOrdersTotal
    absences {
      maxCount
      startDate
      endDate
    }
    contact {
      name
      email
      phone
    }
    contactMemberId
    vendor {
      name
      email
      phone
    }
    vendorPageId
    activeProductsCount
    distributionsCount
    pastDistributionsCount
    nextDistribution {
      distributionId
      start
      end
      placeName
      ordersCount
      ordersTotal
      absencesCount
      orderEnd
    }
    subscriptionsCount
    alternatingSubscriptionsCount
    payments {
      ordersTotal
      paymentsTotal
      dueTotal
      overpaidTotal
      debtorsCount
      areClosed
      isOverdue
    }
    vacancies {
      multiDistribId
      start
      roleNames
    }
  }
}
    `;

/**
 * __useCatalogSummaryQuery__
 *
 * To run a query within a React component, call `useCatalogSummaryQuery` and pass it any options that fit your needs.
 * When your component renders, `useCatalogSummaryQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCatalogSummaryQuery({
 *   variables: {
 *      catalogId: // value for 'catalogId'
 *   },
 * });
 */
export function useCatalogSummaryQuery(baseOptions: ApolloReactHooks.QueryHookOptions<CatalogSummaryQuery, CatalogSummaryQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<CatalogSummaryQuery, CatalogSummaryQueryVariables>(CatalogSummaryDocument, options);
      }
export function useCatalogSummaryLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<CatalogSummaryQuery, CatalogSummaryQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<CatalogSummaryQuery, CatalogSummaryQueryVariables>(CatalogSummaryDocument, options);
        }
export type CatalogSummaryQueryHookResult = ReturnType<typeof useCatalogSummaryQuery>;
export type CatalogSummaryLazyQueryHookResult = ReturnType<typeof useCatalogSummaryLazyQuery>;
export type CatalogSummaryQueryResult = Apollo.QueryResult<CatalogSummaryQuery, CatalogSummaryQueryVariables>;
export const CatalogHomeVisibilityDocument = gql`
    query CatalogHomeVisibility($catalogId: Int!) {
  catalogHomeVisibility(catalogId: $catalogId) {
    visible
    hiddenReasons
    startDate
    endDate
    nextOrdersOpening
  }
}
    `;

/**
 * __useCatalogHomeVisibilityQuery__
 *
 * To run a query within a React component, call `useCatalogHomeVisibilityQuery` and pass it any options that fit your needs.
 * When your component renders, `useCatalogHomeVisibilityQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCatalogHomeVisibilityQuery({
 *   variables: {
 *      catalogId: // value for 'catalogId'
 *   },
 * });
 */
export function useCatalogHomeVisibilityQuery(baseOptions: ApolloReactHooks.QueryHookOptions<CatalogHomeVisibilityQuery, CatalogHomeVisibilityQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<CatalogHomeVisibilityQuery, CatalogHomeVisibilityQueryVariables>(CatalogHomeVisibilityDocument, options);
      }
export function useCatalogHomeVisibilityLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<CatalogHomeVisibilityQuery, CatalogHomeVisibilityQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<CatalogHomeVisibilityQuery, CatalogHomeVisibilityQueryVariables>(CatalogHomeVisibilityDocument, options);
        }
export type CatalogHomeVisibilityQueryHookResult = ReturnType<typeof useCatalogHomeVisibilityQuery>;
export type CatalogHomeVisibilityLazyQueryHookResult = ReturnType<typeof useCatalogHomeVisibilityLazyQuery>;
export type CatalogHomeVisibilityQueryResult = Apollo.QueryResult<CatalogHomeVisibilityQuery, CatalogHomeVisibilityQueryVariables>;
export const AttendanceClassicContractDocument = gql`
    query AttendanceClassicContract($catalogId: Int!, $startDate: DateTime, $endDate: DateTime) {
  attendanceClassicContract(
    catalogId: $catalogId
    startDate: $startDate
    endDate: $endDate
  ) {
    catalog {
      id
      name
      startDate
      endDate
      user {
        id
        firstName
        lastName
        phone
        email
      }
      vendor {
        id
        name
        phone
        email
      }
      group {
        id
        name
        txtDistrib
      }
      products {
        id
        name
        unitType
        qt
      }
    }
    distributions {
      id
      date
      userOrders {
        id
        userId
        smartQt
        productId
        quantity
      }
    }
    subscriptions {
      id
      absentDistribIds
      user {
        id
        lastName
        firstName
        lastName2
        firstName2
        phone
      }
      user2 {
        id
        lastName
        firstName
        lastName2
        firstName2
        phone
      }
    }
  }
}
    `;

/**
 * __useAttendanceClassicContractQuery__
 *
 * To run a query within a React component, call `useAttendanceClassicContractQuery` and pass it any options that fit your needs.
 * When your component renders, `useAttendanceClassicContractQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useAttendanceClassicContractQuery({
 *   variables: {
 *      catalogId: // value for 'catalogId'
 *      startDate: // value for 'startDate'
 *      endDate: // value for 'endDate'
 *   },
 * });
 */
export function useAttendanceClassicContractQuery(baseOptions: ApolloReactHooks.QueryHookOptions<AttendanceClassicContractQuery, AttendanceClassicContractQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<AttendanceClassicContractQuery, AttendanceClassicContractQueryVariables>(AttendanceClassicContractDocument, options);
      }
export function useAttendanceClassicContractLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<AttendanceClassicContractQuery, AttendanceClassicContractQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<AttendanceClassicContractQuery, AttendanceClassicContractQueryVariables>(AttendanceClassicContractDocument, options);
        }
export type AttendanceClassicContractQueryHookResult = ReturnType<typeof useAttendanceClassicContractQuery>;
export type AttendanceClassicContractLazyQueryHookResult = ReturnType<typeof useAttendanceClassicContractLazyQuery>;
export type AttendanceClassicContractQueryResult = Apollo.QueryResult<AttendanceClassicContractQuery, AttendanceClassicContractQueryVariables>;
export const AttendanceVariableContractDocument = gql`
    query AttendanceVariableContract($catalogId: Int!, $distributionId: Int!) {
  attendanceVariableContract(
    catalogId: $catalogId
    distributionId: $distributionId
  ) {
    catalog {
      id
      name
      startDate
      endDate
      user {
        id
        firstName
        lastName
        phone
        email
      }
      vendor {
        id
        name
        phone
        email
      }
      group {
        id
        name
        txtDistrib
      }
    }
    subscriptions {
      id
      balance
      absentDistribIds
      user {
        id
        lastName
        firstName
        lastName2
        firstName2
        phone
      }
    }
    distribution {
      id
      date
      userOrders {
        id
        userId
        quantity
        smartQt
        subscriptionId
        productPrice
        product {
          id
          name
          qt
          unitType
          price
          ref
          multiWeight
        }
      }
      multiDistrib {
        id
        volunteers {
          volunteerRole {
            id
            name
            catalogId
            groupId
          }
          user {
            id
            lastName
            firstName
            phone
            email
          }
        }
      }
    }
  }
}
    `;

/**
 * __useAttendanceVariableContractQuery__
 *
 * To run a query within a React component, call `useAttendanceVariableContractQuery` and pass it any options that fit your needs.
 * When your component renders, `useAttendanceVariableContractQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useAttendanceVariableContractQuery({
 *   variables: {
 *      catalogId: // value for 'catalogId'
 *      distributionId: // value for 'distributionId'
 *   },
 * });
 */
export function useAttendanceVariableContractQuery(baseOptions: ApolloReactHooks.QueryHookOptions<AttendanceVariableContractQuery, AttendanceVariableContractQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<AttendanceVariableContractQuery, AttendanceVariableContractQueryVariables>(AttendanceVariableContractDocument, options);
      }
export function useAttendanceVariableContractLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<AttendanceVariableContractQuery, AttendanceVariableContractQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<AttendanceVariableContractQuery, AttendanceVariableContractQueryVariables>(AttendanceVariableContractDocument, options);
        }
export type AttendanceVariableContractQueryHookResult = ReturnType<typeof useAttendanceVariableContractQuery>;
export type AttendanceVariableContractLazyQueryHookResult = ReturnType<typeof useAttendanceVariableContractLazyQuery>;
export type AttendanceVariableContractQueryResult = Apollo.QueryResult<AttendanceVariableContractQuery, AttendanceVariableContractQueryVariables>;
export const GetCatalogSubscriptionsDocument = gql`
    query getCatalogSubscriptions($id: Int!) {
  catalog(id: $id) {
    id
    type
    name
    subscriptions {
      id
      startDate
      endDate
      user {
        id
        firstName
        lastName
      }
    }
  }
}
    `;

/**
 * __useGetCatalogSubscriptionsQuery__
 *
 * To run a query within a React component, call `useGetCatalogSubscriptionsQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetCatalogSubscriptionsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetCatalogSubscriptionsQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useGetCatalogSubscriptionsQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GetCatalogSubscriptionsQuery, GetCatalogSubscriptionsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetCatalogSubscriptionsQuery, GetCatalogSubscriptionsQueryVariables>(GetCatalogSubscriptionsDocument, options);
      }
export function useGetCatalogSubscriptionsLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetCatalogSubscriptionsQuery, GetCatalogSubscriptionsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetCatalogSubscriptionsQuery, GetCatalogSubscriptionsQueryVariables>(GetCatalogSubscriptionsDocument, options);
        }
export type GetCatalogSubscriptionsQueryHookResult = ReturnType<typeof useGetCatalogSubscriptionsQuery>;
export type GetCatalogSubscriptionsLazyQueryHookResult = ReturnType<typeof useGetCatalogSubscriptionsLazyQuery>;
export type GetCatalogSubscriptionsQueryResult = Apollo.QueryResult<GetCatalogSubscriptionsQuery, GetCatalogSubscriptionsQueryVariables>;
export const CreateGroupDocument = gql`
    mutation CreateGroup($input: CreateGroupInput!) {
  createGroup(input: $input) {
    groupId
    location
  }
}
    `;
export type CreateGroupMutationFn = Apollo.MutationFunction<CreateGroupMutation, CreateGroupMutationVariables>;

/**
 * __useCreateGroupMutation__
 *
 * To run a mutation, you first call `useCreateGroupMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateGroupMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createGroupMutation, { data, loading, error }] = useCreateGroupMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateGroupMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<CreateGroupMutation, CreateGroupMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<CreateGroupMutation, CreateGroupMutationVariables>(CreateGroupDocument, options);
      }
export type CreateGroupMutationHookResult = ReturnType<typeof useCreateGroupMutation>;
export type CreateGroupMutationResult = Apollo.MutationResult<CreateGroupMutation>;
export type CreateGroupMutationOptions = Apollo.BaseMutationOptions<CreateGroupMutation, CreateGroupMutationVariables>;
export const GroupDisabledDocument = gql`
    query groupDisabled($id: Int!) {
  groupPreview(id: $id) {
    id
    disabled
    extUrl
  }
  canManageAllCatalogs(groupId: $id)
}
    `;

/**
 * __useGroupDisabledQuery__
 *
 * To run a query within a React component, call `useGroupDisabledQuery` and pass it any options that fit your needs.
 * When your component renders, `useGroupDisabledQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGroupDisabledQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useGroupDisabledQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GroupDisabledQuery, GroupDisabledQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GroupDisabledQuery, GroupDisabledQueryVariables>(GroupDisabledDocument, options);
      }
export function useGroupDisabledLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GroupDisabledQuery, GroupDisabledQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GroupDisabledQuery, GroupDisabledQueryVariables>(GroupDisabledDocument, options);
        }
export type GroupDisabledQueryHookResult = ReturnType<typeof useGroupDisabledQuery>;
export type GroupDisabledLazyQueryHookResult = ReturnType<typeof useGroupDisabledLazyQuery>;
export type GroupDisabledQueryResult = Apollo.QueryResult<GroupDisabledQuery, GroupDisabledQueryVariables>;
export const SearchAddressesDocument = gql`
    query SearchAddresses($search: String!) {
  searchAddresses(search: $search) {
    label
    lat
    lng
  }
}
    `;

/**
 * __useSearchAddressesQuery__
 *
 * To run a query within a React component, call `useSearchAddressesQuery` and pass it any options that fit your needs.
 * When your component renders, `useSearchAddressesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSearchAddressesQuery({
 *   variables: {
 *      search: // value for 'search'
 *   },
 * });
 */
export function useSearchAddressesQuery(baseOptions: ApolloReactHooks.QueryHookOptions<SearchAddressesQuery, SearchAddressesQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<SearchAddressesQuery, SearchAddressesQueryVariables>(SearchAddressesDocument, options);
      }
export function useSearchAddressesLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<SearchAddressesQuery, SearchAddressesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<SearchAddressesQuery, SearchAddressesQueryVariables>(SearchAddressesDocument, options);
        }
export type SearchAddressesQueryHookResult = ReturnType<typeof useSearchAddressesQuery>;
export type SearchAddressesLazyQueryHookResult = ReturnType<typeof useSearchAddressesLazyQuery>;
export type SearchAddressesQueryResult = Apollo.QueryResult<SearchAddressesQuery, SearchAddressesQueryVariables>;
export const GroupsOnMapDocument = gql`
    query GroupsOnMap {
  groupsOnMap {
    id
    name
    image
    placeId
    place {
      ...Place
    }
  }
}
    ${PlaceFragmentDoc}`;

/**
 * __useGroupsOnMapQuery__
 *
 * To run a query within a React component, call `useGroupsOnMapQuery` and pass it any options that fit your needs.
 * When your component renders, `useGroupsOnMapQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGroupsOnMapQuery({
 *   variables: {
 *   },
 * });
 */
export function useGroupsOnMapQuery(baseOptions?: ApolloReactHooks.QueryHookOptions<GroupsOnMapQuery, GroupsOnMapQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GroupsOnMapQuery, GroupsOnMapQueryVariables>(GroupsOnMapDocument, options);
      }
export function useGroupsOnMapLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GroupsOnMapQuery, GroupsOnMapQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GroupsOnMapQuery, GroupsOnMapQueryVariables>(GroupsOnMapDocument, options);
        }
export type GroupsOnMapQueryHookResult = ReturnType<typeof useGroupsOnMapQuery>;
export type GroupsOnMapLazyQueryHookResult = ReturnType<typeof useGroupsOnMapLazyQuery>;
export type GroupsOnMapQueryResult = Apollo.QueryResult<GroupsOnMapQuery, GroupsOnMapQueryVariables>;
export const GroupPlacesDocument = gql`
    query GroupPlaces($groupId: Int!) {
  groupPlaces(groupId: $groupId) {
    ...GroupPlace
  }
}
    ${GroupPlaceFragmentDoc}`;

/**
 * __useGroupPlacesQuery__
 *
 * To run a query within a React component, call `useGroupPlacesQuery` and pass it any options that fit your needs.
 * When your component renders, `useGroupPlacesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGroupPlacesQuery({
 *   variables: {
 *      groupId: // value for 'groupId'
 *   },
 * });
 */
export function useGroupPlacesQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GroupPlacesQuery, GroupPlacesQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GroupPlacesQuery, GroupPlacesQueryVariables>(GroupPlacesDocument, options);
      }
export function useGroupPlacesLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GroupPlacesQuery, GroupPlacesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GroupPlacesQuery, GroupPlacesQueryVariables>(GroupPlacesDocument, options);
        }
export type GroupPlacesQueryHookResult = ReturnType<typeof useGroupPlacesQuery>;
export type GroupPlacesLazyQueryHookResult = ReturnType<typeof useGroupPlacesLazyQuery>;
export type GroupPlacesQueryResult = Apollo.QueryResult<GroupPlacesQuery, GroupPlacesQueryVariables>;
export const CreatePlaceDocument = gql`
    mutation CreatePlace($groupId: Int!, $input: PlaceInput!) {
  createPlace(groupId: $groupId, input: $input) {
    location
    place {
      ...GroupPlace
    }
  }
}
    ${GroupPlaceFragmentDoc}`;
export type CreatePlaceMutationFn = Apollo.MutationFunction<CreatePlaceMutation, CreatePlaceMutationVariables>;

/**
 * __useCreatePlaceMutation__
 *
 * To run a mutation, you first call `useCreatePlaceMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreatePlaceMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createPlaceMutation, { data, loading, error }] = useCreatePlaceMutation({
 *   variables: {
 *      groupId: // value for 'groupId'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreatePlaceMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<CreatePlaceMutation, CreatePlaceMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<CreatePlaceMutation, CreatePlaceMutationVariables>(CreatePlaceDocument, options);
      }
export type CreatePlaceMutationHookResult = ReturnType<typeof useCreatePlaceMutation>;
export type CreatePlaceMutationResult = Apollo.MutationResult<CreatePlaceMutation>;
export type CreatePlaceMutationOptions = Apollo.BaseMutationOptions<CreatePlaceMutation, CreatePlaceMutationVariables>;
export const UpdatePlaceDocument = gql`
    mutation UpdatePlace($id: Int!, $input: PlaceInput!) {
  updatePlace(id: $id, input: $input) {
    location
    place {
      ...GroupPlace
    }
  }
}
    ${GroupPlaceFragmentDoc}`;
export type UpdatePlaceMutationFn = Apollo.MutationFunction<UpdatePlaceMutation, UpdatePlaceMutationVariables>;

/**
 * __useUpdatePlaceMutation__
 *
 * To run a mutation, you first call `useUpdatePlaceMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdatePlaceMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updatePlaceMutation, { data, loading, error }] = useUpdatePlaceMutation({
 *   variables: {
 *      id: // value for 'id'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdatePlaceMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<UpdatePlaceMutation, UpdatePlaceMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<UpdatePlaceMutation, UpdatePlaceMutationVariables>(UpdatePlaceDocument, options);
      }
export type UpdatePlaceMutationHookResult = ReturnType<typeof useUpdatePlaceMutation>;
export type UpdatePlaceMutationResult = Apollo.MutationResult<UpdatePlaceMutation>;
export type UpdatePlaceMutationOptions = Apollo.BaseMutationOptions<UpdatePlaceMutation, UpdatePlaceMutationVariables>;
export const DeletePlaceDocument = gql`
    mutation DeletePlace($id: Int!, $moveToPlaceId: Int) {
  deletePlace(id: $id, moveToPlaceId: $moveToPlaceId)
}
    `;
export type DeletePlaceMutationFn = Apollo.MutationFunction<DeletePlaceMutation, DeletePlaceMutationVariables>;

/**
 * __useDeletePlaceMutation__
 *
 * To run a mutation, you first call `useDeletePlaceMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useDeletePlaceMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [deletePlaceMutation, { data, loading, error }] = useDeletePlaceMutation({
 *   variables: {
 *      id: // value for 'id'
 *      moveToPlaceId: // value for 'moveToPlaceId'
 *   },
 * });
 */
export function useDeletePlaceMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<DeletePlaceMutation, DeletePlaceMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<DeletePlaceMutation, DeletePlaceMutationVariables>(DeletePlaceDocument, options);
      }
export type DeletePlaceMutationHookResult = ReturnType<typeof useDeletePlaceMutation>;
export type DeletePlaceMutationResult = Apollo.MutationResult<DeletePlaceMutation>;
export type DeletePlaceMutationOptions = Apollo.BaseMutationOptions<DeletePlaceMutation, DeletePlaceMutationVariables>;
export const SetProductImageDocument = gql`
    mutation setProductImage($productId: Int!, $base64EncodedImage: String!, $mimeType: String!, $fileName: String!, $maxWidth: Int!) {
  setProductImage(
    productId: $productId
    base64EncodedImage: $base64EncodedImage
    mimeType: $mimeType
    fileName: $fileName
    maxWidth: $maxWidth
  ) {
    id
  }
}
    `;
export type SetProductImageMutationFn = Apollo.MutationFunction<SetProductImageMutation, SetProductImageMutationVariables>;

/**
 * __useSetProductImageMutation__
 *
 * To run a mutation, you first call `useSetProductImageMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useSetProductImageMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [setProductImageMutation, { data, loading, error }] = useSetProductImageMutation({
 *   variables: {
 *      productId: // value for 'productId'
 *      base64EncodedImage: // value for 'base64EncodedImage'
 *      mimeType: // value for 'mimeType'
 *      fileName: // value for 'fileName'
 *      maxWidth: // value for 'maxWidth'
 *   },
 * });
 */
export function useSetProductImageMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<SetProductImageMutation, SetProductImageMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<SetProductImageMutation, SetProductImageMutationVariables>(SetProductImageDocument, options);
      }
export type SetProductImageMutationHookResult = ReturnType<typeof useSetProductImageMutation>;
export type SetProductImageMutationResult = Apollo.MutationResult<SetProductImageMutation>;
export type SetProductImageMutationOptions = Apollo.BaseMutationOptions<SetProductImageMutation, SetProductImageMutationVariables>;
export const SetGroupImageDocument = gql`
    mutation setGroupImage($groupId: Int!, $base64EncodedImage: String!, $mimeType: String!, $fileName: String!, $maxWidth: Int!) {
  setGroupImage(
    groupId: $groupId
    base64EncodedImage: $base64EncodedImage
    mimeType: $mimeType
    fileName: $fileName
    maxWidth: $maxWidth
  ) {
    id
  }
}
    `;
export type SetGroupImageMutationFn = Apollo.MutationFunction<SetGroupImageMutation, SetGroupImageMutationVariables>;

/**
 * __useSetGroupImageMutation__
 *
 * To run a mutation, you first call `useSetGroupImageMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useSetGroupImageMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [setGroupImageMutation, { data, loading, error }] = useSetGroupImageMutation({
 *   variables: {
 *      groupId: // value for 'groupId'
 *      base64EncodedImage: // value for 'base64EncodedImage'
 *      mimeType: // value for 'mimeType'
 *      fileName: // value for 'fileName'
 *      maxWidth: // value for 'maxWidth'
 *   },
 * });
 */
export function useSetGroupImageMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<SetGroupImageMutation, SetGroupImageMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<SetGroupImageMutation, SetGroupImageMutationVariables>(SetGroupImageDocument, options);
      }
export type SetGroupImageMutationHookResult = ReturnType<typeof useSetGroupImageMutation>;
export type SetGroupImageMutationResult = Apollo.MutationResult<SetGroupImageMutation>;
export type SetGroupImageMutationOptions = Apollo.BaseMutationOptions<SetGroupImageMutation, SetGroupImageMutationVariables>;
export const SetVendorImageDocument = gql`
    mutation setVendorImage($vendorId: Int!, $base64EncodedImage: String!, $mimeType: String!, $fileName: String!, $maxWidth: Int!) {
  setVendorImage(
    vendorId: $vendorId
    base64EncodedImage: $base64EncodedImage
    mimeType: $mimeType
    fileName: $fileName
    maxWidth: $maxWidth
  ) {
    id
  }
}
    `;
export type SetVendorImageMutationFn = Apollo.MutationFunction<SetVendorImageMutation, SetVendorImageMutationVariables>;

/**
 * __useSetVendorImageMutation__
 *
 * To run a mutation, you first call `useSetVendorImageMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useSetVendorImageMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [setVendorImageMutation, { data, loading, error }] = useSetVendorImageMutation({
 *   variables: {
 *      vendorId: // value for 'vendorId'
 *      base64EncodedImage: // value for 'base64EncodedImage'
 *      mimeType: // value for 'mimeType'
 *      fileName: // value for 'fileName'
 *      maxWidth: // value for 'maxWidth'
 *   },
 * });
 */
export function useSetVendorImageMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<SetVendorImageMutation, SetVendorImageMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<SetVendorImageMutation, SetVendorImageMutationVariables>(SetVendorImageDocument, options);
      }
export type SetVendorImageMutationHookResult = ReturnType<typeof useSetVendorImageMutation>;
export type SetVendorImageMutationResult = Apollo.MutationResult<SetVendorImageMutation>;
export type SetVendorImageMutationOptions = Apollo.BaseMutationOptions<SetVendorImageMutation, SetVendorImageMutationVariables>;
export const CreateVendorImageDocument = gql`
    mutation createVendorImage($vendorId: Int!, $base64EncodedImage: String!, $mimeType: String!, $fileName: String!, $maxWidth: Int!) {
  createVendorImage(
    vendorId: $vendorId
    base64EncodedImage: $base64EncodedImage
    mimeType: $mimeType
    fileName: $fileName
    maxWidth: $maxWidth
  ) {
    name
    url
  }
}
    `;
export type CreateVendorImageMutationFn = Apollo.MutationFunction<CreateVendorImageMutation, CreateVendorImageMutationVariables>;

/**
 * __useCreateVendorImageMutation__
 *
 * To run a mutation, you first call `useCreateVendorImageMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateVendorImageMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createVendorImageMutation, { data, loading, error }] = useCreateVendorImageMutation({
 *   variables: {
 *      vendorId: // value for 'vendorId'
 *      base64EncodedImage: // value for 'base64EncodedImage'
 *      mimeType: // value for 'mimeType'
 *      fileName: // value for 'fileName'
 *      maxWidth: // value for 'maxWidth'
 *   },
 * });
 */
export function useCreateVendorImageMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<CreateVendorImageMutation, CreateVendorImageMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<CreateVendorImageMutation, CreateVendorImageMutationVariables>(CreateVendorImageDocument, options);
      }
export type CreateVendorImageMutationHookResult = ReturnType<typeof useCreateVendorImageMutation>;
export type CreateVendorImageMutationResult = Apollo.MutationResult<CreateVendorImageMutation>;
export type CreateVendorImageMutationOptions = Apollo.BaseMutationOptions<CreateVendorImageMutation, CreateVendorImageMutationVariables>;
export const GetInvitedUserToRegisterDocument = gql`
    query getInvitedUserToRegister($email: String!, $groupId: Int!, $invitationKey: String!) {
  getInvitedUserToRegister(
    email: $email
    groupId: $groupId
    invitationKey: $invitationKey
  ) {
    firstName
    lastName
    email
    phone
    address1
    address2
    zipCode
    city
    firstName2
    lastName2
    email2
    phone2
  }
}
    `;

/**
 * __useGetInvitedUserToRegisterQuery__
 *
 * To run a query within a React component, call `useGetInvitedUserToRegisterQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetInvitedUserToRegisterQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetInvitedUserToRegisterQuery({
 *   variables: {
 *      email: // value for 'email'
 *      groupId: // value for 'groupId'
 *      invitationKey: // value for 'invitationKey'
 *   },
 * });
 */
export function useGetInvitedUserToRegisterQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GetInvitedUserToRegisterQuery, GetInvitedUserToRegisterQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetInvitedUserToRegisterQuery, GetInvitedUserToRegisterQueryVariables>(GetInvitedUserToRegisterDocument, options);
      }
export function useGetInvitedUserToRegisterLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetInvitedUserToRegisterQuery, GetInvitedUserToRegisterQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetInvitedUserToRegisterQuery, GetInvitedUserToRegisterQueryVariables>(GetInvitedUserToRegisterDocument, options);
        }
export type GetInvitedUserToRegisterQueryHookResult = ReturnType<typeof useGetInvitedUserToRegisterQuery>;
export type GetInvitedUserToRegisterLazyQueryHookResult = ReturnType<typeof useGetInvitedUserToRegisterLazyQuery>;
export type GetInvitedUserToRegisterQueryResult = Apollo.QueryResult<GetInvitedUserToRegisterQuery, GetInvitedUserToRegisterQueryVariables>;
export const IsEmailRegisteredDocument = gql`
    query isEmailRegistered($email: String!) {
  isEmailRegistered(email: $email)
}
    `;

/**
 * __useIsEmailRegisteredQuery__
 *
 * To run a query within a React component, call `useIsEmailRegisteredQuery` and pass it any options that fit your needs.
 * When your component renders, `useIsEmailRegisteredQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useIsEmailRegisteredQuery({
 *   variables: {
 *      email: // value for 'email'
 *   },
 * });
 */
export function useIsEmailRegisteredQuery(baseOptions: ApolloReactHooks.QueryHookOptions<IsEmailRegisteredQuery, IsEmailRegisteredQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<IsEmailRegisteredQuery, IsEmailRegisteredQueryVariables>(IsEmailRegisteredDocument, options);
      }
export function useIsEmailRegisteredLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<IsEmailRegisteredQuery, IsEmailRegisteredQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<IsEmailRegisteredQuery, IsEmailRegisteredQueryVariables>(IsEmailRegisteredDocument, options);
        }
export type IsEmailRegisteredQueryHookResult = ReturnType<typeof useIsEmailRegisteredQuery>;
export type IsEmailRegisteredLazyQueryHookResult = ReturnType<typeof useIsEmailRegisteredLazyQuery>;
export type IsEmailRegisteredQueryResult = Apollo.QueryResult<IsEmailRegisteredQuery, IsEmailRegisteredQueryVariables>;
export const MassPaymentsFormDocument = gql`
    query MassPaymentsForm($catalogId: Int!) {
  massPaymentsForm(catalogId: $catalogId) {
    catalogId
    paymentTypes
    subscriptions {
      subscriptionId
      userId
      isSplit
      user {
        firstName
        lastName
      }
      user2 {
        firstName
        lastName
      }
      startDate
      endDate
      balance
    }
  }
}
    `;

/**
 * __useMassPaymentsFormQuery__
 *
 * To run a query within a React component, call `useMassPaymentsFormQuery` and pass it any options that fit your needs.
 * When your component renders, `useMassPaymentsFormQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useMassPaymentsFormQuery({
 *   variables: {
 *      catalogId: // value for 'catalogId'
 *   },
 * });
 */
export function useMassPaymentsFormQuery(baseOptions: ApolloReactHooks.QueryHookOptions<MassPaymentsFormQuery, MassPaymentsFormQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<MassPaymentsFormQuery, MassPaymentsFormQueryVariables>(MassPaymentsFormDocument, options);
      }
export function useMassPaymentsFormLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<MassPaymentsFormQuery, MassPaymentsFormQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<MassPaymentsFormQuery, MassPaymentsFormQueryVariables>(MassPaymentsFormDocument, options);
        }
export type MassPaymentsFormQueryHookResult = ReturnType<typeof useMassPaymentsFormQuery>;
export type MassPaymentsFormLazyQueryHookResult = ReturnType<typeof useMassPaymentsFormLazyQuery>;
export type MassPaymentsFormQueryResult = Apollo.QueryResult<MassPaymentsFormQuery, MassPaymentsFormQueryVariables>;
export const RecordMassPaymentsDocument = gql`
    mutation RecordMassPayments($catalogId: Int!, $input: MassPaymentsInput!) {
  recordMassPayments(catalogId: $catalogId, input: $input)
}
    `;
export type RecordMassPaymentsMutationFn = Apollo.MutationFunction<RecordMassPaymentsMutation, RecordMassPaymentsMutationVariables>;

/**
 * __useRecordMassPaymentsMutation__
 *
 * To run a mutation, you first call `useRecordMassPaymentsMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useRecordMassPaymentsMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [recordMassPaymentsMutation, { data, loading, error }] = useRecordMassPaymentsMutation({
 *   variables: {
 *      catalogId: // value for 'catalogId'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useRecordMassPaymentsMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<RecordMassPaymentsMutation, RecordMassPaymentsMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<RecordMassPaymentsMutation, RecordMassPaymentsMutationVariables>(RecordMassPaymentsDocument, options);
      }
export type RecordMassPaymentsMutationHookResult = ReturnType<typeof useRecordMassPaymentsMutation>;
export type RecordMassPaymentsMutationResult = Apollo.MutationResult<RecordMassPaymentsMutation>;
export type RecordMassPaymentsMutationOptions = Apollo.BaseMutationOptions<RecordMassPaymentsMutation, RecordMassPaymentsMutationVariables>;
export const MemberBalancesDocument = gql`
    query MemberBalances($groupId: Int!) {
  memberBalances(groupId: $groupId) {
    userId
    firstName
    lastName
    balance
  }
}
    `;

/**
 * __useMemberBalancesQuery__
 *
 * To run a query within a React component, call `useMemberBalancesQuery` and pass it any options that fit your needs.
 * When your component renders, `useMemberBalancesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useMemberBalancesQuery({
 *   variables: {
 *      groupId: // value for 'groupId'
 *   },
 * });
 */
export function useMemberBalancesQuery(baseOptions: ApolloReactHooks.QueryHookOptions<MemberBalancesQuery, MemberBalancesQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<MemberBalancesQuery, MemberBalancesQueryVariables>(MemberBalancesDocument, options);
      }
export function useMemberBalancesLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<MemberBalancesQuery, MemberBalancesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<MemberBalancesQuery, MemberBalancesQueryVariables>(MemberBalancesDocument, options);
        }
export type MemberBalancesQueryHookResult = ReturnType<typeof useMemberBalancesQuery>;
export type MemberBalancesLazyQueryHookResult = ReturnType<typeof useMemberBalancesLazyQuery>;
export type MemberBalancesQueryResult = Apollo.QueryResult<MemberBalancesQuery, MemberBalancesQueryVariables>;
export const InitMembersDocument = gql`
    query initMembers($groupId: Int!) {
  me {
    ...User
  }
  groupPreviewMembers(id: $groupId) {
    membershipFee
    hasMembership
  }
  getUserLists(groupId: $groupId, withCounts: false) {
    type
    count
    data
  }
}
    ${UserFragmentDoc}`;

/**
 * __useInitMembersQuery__
 *
 * To run a query within a React component, call `useInitMembersQuery` and pass it any options that fit your needs.
 * When your component renders, `useInitMembersQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useInitMembersQuery({
 *   variables: {
 *      groupId: // value for 'groupId'
 *   },
 * });
 */
export function useInitMembersQuery(baseOptions: ApolloReactHooks.QueryHookOptions<InitMembersQuery, InitMembersQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<InitMembersQuery, InitMembersQueryVariables>(InitMembersDocument, options);
      }
export function useInitMembersLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<InitMembersQuery, InitMembersQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<InitMembersQuery, InitMembersQueryVariables>(InitMembersDocument, options);
        }
export type InitMembersQueryHookResult = ReturnType<typeof useInitMembersQuery>;
export type InitMembersLazyQueryHookResult = ReturnType<typeof useInitMembersLazyQuery>;
export type InitMembersQueryResult = Apollo.QueryResult<InitMembersQuery, InitMembersQueryVariables>;
export const GetUserListCountDocument = gql`
    query GetUserListCount($groupId: Int!, $listType: String!) {
  getUserListCount(groupId: $groupId, listType: $listType) {
    type
    count
    data
  }
}
    `;

/**
 * __useGetUserListCountQuery__
 *
 * To run a query within a React component, call `useGetUserListCountQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetUserListCountQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetUserListCountQuery({
 *   variables: {
 *      groupId: // value for 'groupId'
 *      listType: // value for 'listType'
 *   },
 * });
 */
export function useGetUserListCountQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GetUserListCountQuery, GetUserListCountQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetUserListCountQuery, GetUserListCountQueryVariables>(GetUserListCountDocument, options);
      }
export function useGetUserListCountLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetUserListCountQuery, GetUserListCountQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetUserListCountQuery, GetUserListCountQueryVariables>(GetUserListCountDocument, options);
        }
export type GetUserListCountQueryHookResult = ReturnType<typeof useGetUserListCountQuery>;
export type GetUserListCountLazyQueryHookResult = ReturnType<typeof useGetUserListCountLazyQuery>;
export type GetUserListCountQueryResult = Apollo.QueryResult<GetUserListCountQuery, GetUserListCountQueryVariables>;
export const GetMembersOfGroupByListTypeDocument = gql`
    query getMembersOfGroupByListType($listType: String!, $groupId: Int!, $data: String) {
  getUserListInGroupByListType(
    listType: $listType
    groupId: $groupId
    data: $data
  ) {
    id
    firstName
    lastName
    firstName2
    lastName2
    city
    zipCode
    address1
    address2
    email
    phone
    email2
    phone2
  }
}
    `;

/**
 * __useGetMembersOfGroupByListTypeQuery__
 *
 * To run a query within a React component, call `useGetMembersOfGroupByListTypeQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetMembersOfGroupByListTypeQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetMembersOfGroupByListTypeQuery({
 *   variables: {
 *      listType: // value for 'listType'
 *      groupId: // value for 'groupId'
 *      data: // value for 'data'
 *   },
 * });
 */
export function useGetMembersOfGroupByListTypeQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GetMembersOfGroupByListTypeQuery, GetMembersOfGroupByListTypeQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetMembersOfGroupByListTypeQuery, GetMembersOfGroupByListTypeQueryVariables>(GetMembersOfGroupByListTypeDocument, options);
      }
export function useGetMembersOfGroupByListTypeLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetMembersOfGroupByListTypeQuery, GetMembersOfGroupByListTypeQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetMembersOfGroupByListTypeQuery, GetMembersOfGroupByListTypeQueryVariables>(GetMembersOfGroupByListTypeDocument, options);
        }
export type GetMembersOfGroupByListTypeQueryHookResult = ReturnType<typeof useGetMembersOfGroupByListTypeQuery>;
export type GetMembersOfGroupByListTypeLazyQueryHookResult = ReturnType<typeof useGetMembersOfGroupByListTypeLazyQuery>;
export type GetMembersOfGroupByListTypeQueryResult = Apollo.QueryResult<GetMembersOfGroupByListTypeQuery, GetMembersOfGroupByListTypeQueryVariables>;
export const GetWaitingListsOfGroupDocument = gql`
    query getWaitingListsOfGroup($groupId: Int!) {
  getWaitingListsOfGroup(groupId: $groupId) {
    user {
      id
      firstName
      lastName
      firstName2
      lastName2
      email
      phone
    }
    date
    message
  }
}
    `;

/**
 * __useGetWaitingListsOfGroupQuery__
 *
 * To run a query within a React component, call `useGetWaitingListsOfGroupQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetWaitingListsOfGroupQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetWaitingListsOfGroupQuery({
 *   variables: {
 *      groupId: // value for 'groupId'
 *   },
 * });
 */
export function useGetWaitingListsOfGroupQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GetWaitingListsOfGroupQuery, GetWaitingListsOfGroupQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetWaitingListsOfGroupQuery, GetWaitingListsOfGroupQueryVariables>(GetWaitingListsOfGroupDocument, options);
      }
export function useGetWaitingListsOfGroupLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetWaitingListsOfGroupQuery, GetWaitingListsOfGroupQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetWaitingListsOfGroupQuery, GetWaitingListsOfGroupQueryVariables>(GetWaitingListsOfGroupDocument, options);
        }
export type GetWaitingListsOfGroupQueryHookResult = ReturnType<typeof useGetWaitingListsOfGroupQuery>;
export type GetWaitingListsOfGroupLazyQueryHookResult = ReturnType<typeof useGetWaitingListsOfGroupLazyQuery>;
export type GetWaitingListsOfGroupQueryResult = Apollo.QueryResult<GetWaitingListsOfGroupQuery, GetWaitingListsOfGroupQueryVariables>;
export const MoveBackToWaitingListDocument = gql`
    mutation moveBackToWaitingList($userIds: [Int!]!, $groupId: Int!, $message: String!) {
  moveBackToWaitingList(userIds: $userIds, groupId: $groupId, message: $message) {
    success {
      amapId
      userId
    }
    errors {
      userId
      message
    }
  }
}
    `;
export type MoveBackToWaitingListMutationFn = Apollo.MutationFunction<MoveBackToWaitingListMutation, MoveBackToWaitingListMutationVariables>;

/**
 * __useMoveBackToWaitingListMutation__
 *
 * To run a mutation, you first call `useMoveBackToWaitingListMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useMoveBackToWaitingListMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [moveBackToWaitingListMutation, { data, loading, error }] = useMoveBackToWaitingListMutation({
 *   variables: {
 *      userIds: // value for 'userIds'
 *      groupId: // value for 'groupId'
 *      message: // value for 'message'
 *   },
 * });
 */
export function useMoveBackToWaitingListMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<MoveBackToWaitingListMutation, MoveBackToWaitingListMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<MoveBackToWaitingListMutation, MoveBackToWaitingListMutationVariables>(MoveBackToWaitingListDocument, options);
      }
export type MoveBackToWaitingListMutationHookResult = ReturnType<typeof useMoveBackToWaitingListMutation>;
export type MoveBackToWaitingListMutationResult = Apollo.MutationResult<MoveBackToWaitingListMutation>;
export type MoveBackToWaitingListMutationOptions = Apollo.BaseMutationOptions<MoveBackToWaitingListMutation, MoveBackToWaitingListMutationVariables>;
export const RemoveUsersFromGroupDocument = gql`
    mutation removeUsersFromGroup($userIds: [Int!]!, $groupId: Int!) {
  removeUsersFromGroup(userIds: $userIds, groupId: $groupId) {
    success {
      groupId
      userId
    }
    errors {
      userId
      message
    }
  }
}
    `;
export type RemoveUsersFromGroupMutationFn = Apollo.MutationFunction<RemoveUsersFromGroupMutation, RemoveUsersFromGroupMutationVariables>;

/**
 * __useRemoveUsersFromGroupMutation__
 *
 * To run a mutation, you first call `useRemoveUsersFromGroupMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useRemoveUsersFromGroupMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [removeUsersFromGroupMutation, { data, loading, error }] = useRemoveUsersFromGroupMutation({
 *   variables: {
 *      userIds: // value for 'userIds'
 *      groupId: // value for 'groupId'
 *   },
 * });
 */
export function useRemoveUsersFromGroupMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<RemoveUsersFromGroupMutation, RemoveUsersFromGroupMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<RemoveUsersFromGroupMutation, RemoveUsersFromGroupMutationVariables>(RemoveUsersFromGroupDocument, options);
      }
export type RemoveUsersFromGroupMutationHookResult = ReturnType<typeof useRemoveUsersFromGroupMutation>;
export type RemoveUsersFromGroupMutationResult = Apollo.MutationResult<RemoveUsersFromGroupMutation>;
export type RemoveUsersFromGroupMutationOptions = Apollo.BaseMutationOptions<RemoveUsersFromGroupMutation, RemoveUsersFromGroupMutationVariables>;
export const ApproveRequestDocument = gql`
    mutation approveRequest($userId: Int!, $groupId: Int!) {
  approveRequest(userId: $userId, groupId: $groupId) {
    userId
  }
}
    `;
export type ApproveRequestMutationFn = Apollo.MutationFunction<ApproveRequestMutation, ApproveRequestMutationVariables>;

/**
 * __useApproveRequestMutation__
 *
 * To run a mutation, you first call `useApproveRequestMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useApproveRequestMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [approveRequestMutation, { data, loading, error }] = useApproveRequestMutation({
 *   variables: {
 *      userId: // value for 'userId'
 *      groupId: // value for 'groupId'
 *   },
 * });
 */
export function useApproveRequestMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<ApproveRequestMutation, ApproveRequestMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<ApproveRequestMutation, ApproveRequestMutationVariables>(ApproveRequestDocument, options);
      }
export type ApproveRequestMutationHookResult = ReturnType<typeof useApproveRequestMutation>;
export type ApproveRequestMutationResult = Apollo.MutationResult<ApproveRequestMutation>;
export type ApproveRequestMutationOptions = Apollo.BaseMutationOptions<ApproveRequestMutation, ApproveRequestMutationVariables>;
export const CancelRequestDocument = gql`
    mutation cancelRequest($userId: Int!, $groupId: Int!) {
  cancelRequest(userId: $userId, groupId: $groupId) {
    userId
  }
}
    `;
export type CancelRequestMutationFn = Apollo.MutationFunction<CancelRequestMutation, CancelRequestMutationVariables>;

/**
 * __useCancelRequestMutation__
 *
 * To run a mutation, you first call `useCancelRequestMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCancelRequestMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [cancelRequestMutation, { data, loading, error }] = useCancelRequestMutation({
 *   variables: {
 *      userId: // value for 'userId'
 *      groupId: // value for 'groupId'
 *   },
 * });
 */
export function useCancelRequestMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<CancelRequestMutation, CancelRequestMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<CancelRequestMutation, CancelRequestMutationVariables>(CancelRequestDocument, options);
      }
export type CancelRequestMutationHookResult = ReturnType<typeof useCancelRequestMutation>;
export type CancelRequestMutationResult = Apollo.MutationResult<CancelRequestMutation>;
export type CancelRequestMutationOptions = Apollo.BaseMutationOptions<CancelRequestMutation, CancelRequestMutationVariables>;
export const CreateMembershipsDocument = gql`
    mutation createMemberships($input: CreateMembershipsInput!) {
  createMemberships(input: $input) {
    success {
      date
      amount
    }
    errors {
      userId
      message
    }
  }
}
    `;
export type CreateMembershipsMutationFn = Apollo.MutationFunction<CreateMembershipsMutation, CreateMembershipsMutationVariables>;

/**
 * __useCreateMembershipsMutation__
 *
 * To run a mutation, you first call `useCreateMembershipsMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateMembershipsMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createMembershipsMutation, { data, loading, error }] = useCreateMembershipsMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateMembershipsMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<CreateMembershipsMutation, CreateMembershipsMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<CreateMembershipsMutation, CreateMembershipsMutationVariables>(CreateMembershipsDocument, options);
      }
export type CreateMembershipsMutationHookResult = ReturnType<typeof useCreateMembershipsMutation>;
export type CreateMembershipsMutationResult = Apollo.MutationResult<CreateMembershipsMutation>;
export type CreateMembershipsMutationOptions = Apollo.BaseMutationOptions<CreateMembershipsMutation, CreateMembershipsMutationVariables>;
export const GetUsersFromEmailsDocument = gql`
    query getUsersFromEmails($groupId: Int!, $emails: [String!]!) {
  getUsersFromEmails(groupId: $groupId, emails: $emails) {
    id
    firstName
    lastName
    email
    email2
  }
}
    `;

/**
 * __useGetUsersFromEmailsQuery__
 *
 * To run a query within a React component, call `useGetUsersFromEmailsQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetUsersFromEmailsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetUsersFromEmailsQuery({
 *   variables: {
 *      groupId: // value for 'groupId'
 *      emails: // value for 'emails'
 *   },
 * });
 */
export function useGetUsersFromEmailsQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GetUsersFromEmailsQuery, GetUsersFromEmailsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetUsersFromEmailsQuery, GetUsersFromEmailsQueryVariables>(GetUsersFromEmailsDocument, options);
      }
export function useGetUsersFromEmailsLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetUsersFromEmailsQuery, GetUsersFromEmailsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetUsersFromEmailsQuery, GetUsersFromEmailsQueryVariables>(GetUsersFromEmailsDocument, options);
        }
export type GetUsersFromEmailsQueryHookResult = ReturnType<typeof useGetUsersFromEmailsQuery>;
export type GetUsersFromEmailsLazyQueryHookResult = ReturnType<typeof useGetUsersFromEmailsLazyQuery>;
export type GetUsersFromEmailsQueryResult = Apollo.QueryResult<GetUsersFromEmailsQuery, GetUsersFromEmailsQueryVariables>;
export const SendInvitesToNewMembersDocument = gql`
    mutation sendInvitesToNewMembers($groupId: Int!, $withAccounts: [String!]!, $withoutAccounts: [SendInvitesToNewMembersInput!]!) {
  sendInvitesToNewMembers(
    groupId: $groupId
    withAccounts: $withAccounts
    withoutAccounts: $withoutAccounts
  ) {
    withAccounts
    withoutAccounts
    invitedAccounts
  }
}
    `;
export type SendInvitesToNewMembersMutationFn = Apollo.MutationFunction<SendInvitesToNewMembersMutation, SendInvitesToNewMembersMutationVariables>;

/**
 * __useSendInvitesToNewMembersMutation__
 *
 * To run a mutation, you first call `useSendInvitesToNewMembersMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useSendInvitesToNewMembersMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [sendInvitesToNewMembersMutation, { data, loading, error }] = useSendInvitesToNewMembersMutation({
 *   variables: {
 *      groupId: // value for 'groupId'
 *      withAccounts: // value for 'withAccounts'
 *      withoutAccounts: // value for 'withoutAccounts'
 *   },
 * });
 */
export function useSendInvitesToNewMembersMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<SendInvitesToNewMembersMutation, SendInvitesToNewMembersMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<SendInvitesToNewMembersMutation, SendInvitesToNewMembersMutationVariables>(SendInvitesToNewMembersDocument, options);
      }
export type SendInvitesToNewMembersMutationHookResult = ReturnType<typeof useSendInvitesToNewMembersMutation>;
export type SendInvitesToNewMembersMutationResult = Apollo.MutationResult<SendInvitesToNewMembersMutation>;
export type SendInvitesToNewMembersMutationOptions = Apollo.BaseMutationOptions<SendInvitesToNewMembersMutation, SendInvitesToNewMembersMutationVariables>;
export const ImportAndCreateMembersDocument = gql`
    mutation importAndCreateMembers($groupId: Int!, $withAccounts: [String!]!, $withoutAccounts: [SendInvitesToNewMembersInput!]!) {
  importAndCreateMembers(
    groupId: $groupId
    withAccounts: $withAccounts
    withoutAccounts: $withoutAccounts
  ) {
    withAccounts
    withoutAccounts
    invitedAccounts
  }
}
    `;
export type ImportAndCreateMembersMutationFn = Apollo.MutationFunction<ImportAndCreateMembersMutation, ImportAndCreateMembersMutationVariables>;

/**
 * __useImportAndCreateMembersMutation__
 *
 * To run a mutation, you first call `useImportAndCreateMembersMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useImportAndCreateMembersMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [importAndCreateMembersMutation, { data, loading, error }] = useImportAndCreateMembersMutation({
 *   variables: {
 *      groupId: // value for 'groupId'
 *      withAccounts: // value for 'withAccounts'
 *      withoutAccounts: // value for 'withoutAccounts'
 *   },
 * });
 */
export function useImportAndCreateMembersMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<ImportAndCreateMembersMutation, ImportAndCreateMembersMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<ImportAndCreateMembersMutation, ImportAndCreateMembersMutationVariables>(ImportAndCreateMembersDocument, options);
      }
export type ImportAndCreateMembersMutationHookResult = ReturnType<typeof useImportAndCreateMembersMutation>;
export type ImportAndCreateMembersMutationResult = Apollo.MutationResult<ImportAndCreateMembersMutation>;
export type ImportAndCreateMembersMutationOptions = Apollo.BaseMutationOptions<ImportAndCreateMembersMutation, ImportAndCreateMembersMutationVariables>;
export const GetUserMembershipsDocument = gql`
    query getUserMemberships($userId: Int!, $groupId: Int!) {
  getUserMemberships(userId: $userId, groupId: $groupId) {
    year
    name
    amount
    date
  }
}
    `;

/**
 * __useGetUserMembershipsQuery__
 *
 * To run a query within a React component, call `useGetUserMembershipsQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetUserMembershipsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetUserMembershipsQuery({
 *   variables: {
 *      userId: // value for 'userId'
 *      groupId: // value for 'groupId'
 *   },
 * });
 */
export function useGetUserMembershipsQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GetUserMembershipsQuery, GetUserMembershipsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetUserMembershipsQuery, GetUserMembershipsQueryVariables>(GetUserMembershipsDocument, options);
      }
export function useGetUserMembershipsLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetUserMembershipsQuery, GetUserMembershipsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetUserMembershipsQuery, GetUserMembershipsQueryVariables>(GetUserMembershipsDocument, options);
        }
export type GetUserMembershipsQueryHookResult = ReturnType<typeof useGetUserMembershipsQuery>;
export type GetUserMembershipsLazyQueryHookResult = ReturnType<typeof useGetUserMembershipsLazyQuery>;
export type GetUserMembershipsQueryResult = Apollo.QueryResult<GetUserMembershipsQuery, GetUserMembershipsQueryVariables>;
export const GetMembershipFormDataDocument = gql`
    query getMembershipFormData($userId: Int!, $groupId: Int!) {
  getMembershipFormData(userId: $userId, groupId: $groupId) {
    availableYears {
      name
      id
    }
    membershipFee
    distributions {
      id
      distribStartDate
    }
  }
}
    `;

/**
 * __useGetMembershipFormDataQuery__
 *
 * To run a query within a React component, call `useGetMembershipFormDataQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetMembershipFormDataQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetMembershipFormDataQuery({
 *   variables: {
 *      userId: // value for 'userId'
 *      groupId: // value for 'groupId'
 *   },
 * });
 */
export function useGetMembershipFormDataQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GetMembershipFormDataQuery, GetMembershipFormDataQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetMembershipFormDataQuery, GetMembershipFormDataQueryVariables>(GetMembershipFormDataDocument, options);
      }
export function useGetMembershipFormDataLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetMembershipFormDataQuery, GetMembershipFormDataQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetMembershipFormDataQuery, GetMembershipFormDataQueryVariables>(GetMembershipFormDataDocument, options);
        }
export type GetMembershipFormDataQueryHookResult = ReturnType<typeof useGetMembershipFormDataQuery>;
export type GetMembershipFormDataLazyQueryHookResult = ReturnType<typeof useGetMembershipFormDataLazyQuery>;
export type GetMembershipFormDataQueryResult = Apollo.QueryResult<GetMembershipFormDataQuery, GetMembershipFormDataQueryVariables>;
export const CreateMembershipDocument = gql`
    mutation createMembership($input: CreateMembershipInput!) {
  createMembership(input: $input) {
    date
    amount
  }
}
    `;
export type CreateMembershipMutationFn = Apollo.MutationFunction<CreateMembershipMutation, CreateMembershipMutationVariables>;

/**
 * __useCreateMembershipMutation__
 *
 * To run a mutation, you first call `useCreateMembershipMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateMembershipMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createMembershipMutation, { data, loading, error }] = useCreateMembershipMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateMembershipMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<CreateMembershipMutation, CreateMembershipMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<CreateMembershipMutation, CreateMembershipMutationVariables>(CreateMembershipDocument, options);
      }
export type CreateMembershipMutationHookResult = ReturnType<typeof useCreateMembershipMutation>;
export type CreateMembershipMutationResult = Apollo.MutationResult<CreateMembershipMutation>;
export type CreateMembershipMutationOptions = Apollo.BaseMutationOptions<CreateMembershipMutation, CreateMembershipMutationVariables>;
export const DeleteMembershipDocument = gql`
    mutation deleteMembership($userId: Int!, $groupId: Int!, $year: Int!) {
  deleteMembership(userId: $userId, groupId: $groupId, year: $year)
}
    `;
export type DeleteMembershipMutationFn = Apollo.MutationFunction<DeleteMembershipMutation, DeleteMembershipMutationVariables>;

/**
 * __useDeleteMembershipMutation__
 *
 * To run a mutation, you first call `useDeleteMembershipMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useDeleteMembershipMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [deleteMembershipMutation, { data, loading, error }] = useDeleteMembershipMutation({
 *   variables: {
 *      userId: // value for 'userId'
 *      groupId: // value for 'groupId'
 *      year: // value for 'year'
 *   },
 * });
 */
export function useDeleteMembershipMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<DeleteMembershipMutation, DeleteMembershipMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<DeleteMembershipMutation, DeleteMembershipMutationVariables>(DeleteMembershipDocument, options);
      }
export type DeleteMembershipMutationHookResult = ReturnType<typeof useDeleteMembershipMutation>;
export type DeleteMembershipMutationResult = Apollo.MutationResult<DeleteMembershipMutation>;
export type DeleteMembershipMutationOptions = Apollo.BaseMutationOptions<DeleteMembershipMutation, DeleteMembershipMutationVariables>;
export const InitMessagingServiceDocument = gql`
    query initMessagingService($groupId: Int!, $recipientIds: [Int!]!) {
  me {
    ...User
  }
  groupPreview(id: $groupId) {
    id
    name
  }
  getUserLists(groupId: $groupId, withCounts: false) {
    type
    count
    data
  }
  getEmailRecipientsByUserIds(ids: $recipientIds, inGroup: $groupId) {
    id
    firstName
    lastName
    firstName2
    lastName2
    email
    email2
  }
}
    ${UserFragmentDoc}`;

/**
 * __useInitMessagingServiceQuery__
 *
 * To run a query within a React component, call `useInitMessagingServiceQuery` and pass it any options that fit your needs.
 * When your component renders, `useInitMessagingServiceQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useInitMessagingServiceQuery({
 *   variables: {
 *      groupId: // value for 'groupId'
 *      recipientIds: // value for 'recipientIds'
 *   },
 * });
 */
export function useInitMessagingServiceQuery(baseOptions: ApolloReactHooks.QueryHookOptions<InitMessagingServiceQuery, InitMessagingServiceQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<InitMessagingServiceQuery, InitMessagingServiceQueryVariables>(InitMessagingServiceDocument, options);
      }
export function useInitMessagingServiceLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<InitMessagingServiceQuery, InitMessagingServiceQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<InitMessagingServiceQuery, InitMessagingServiceQueryVariables>(InitMessagingServiceDocument, options);
        }
export type InitMessagingServiceQueryHookResult = ReturnType<typeof useInitMessagingServiceQuery>;
export type InitMessagingServiceLazyQueryHookResult = ReturnType<typeof useInitMessagingServiceLazyQuery>;
export type InitMessagingServiceQueryResult = Apollo.QueryResult<InitMessagingServiceQuery, InitMessagingServiceQueryVariables>;
export const GetLatestMessagesDocument = gql`
    query GetLatestMessages {
  getLatestMessages {
    date
    slateContent
    title
    attachments {
      ... on EmbeddedImageAttachment {
        cid
        content
        contentType
        filename
      }
      ... on OtherAttachment {
        fileName
        fileContent: content
        contentType
        encoding
      }
    }
    group {
      name
    }
  }
}
    `;

/**
 * __useGetLatestMessagesQuery__
 *
 * To run a query within a React component, call `useGetLatestMessagesQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetLatestMessagesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetLatestMessagesQuery({
 *   variables: {
 *   },
 * });
 */
export function useGetLatestMessagesQuery(baseOptions?: ApolloReactHooks.QueryHookOptions<GetLatestMessagesQuery, GetLatestMessagesQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetLatestMessagesQuery, GetLatestMessagesQueryVariables>(GetLatestMessagesDocument, options);
      }
export function useGetLatestMessagesLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetLatestMessagesQuery, GetLatestMessagesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetLatestMessagesQuery, GetLatestMessagesQueryVariables>(GetLatestMessagesDocument, options);
        }
export type GetLatestMessagesQueryHookResult = ReturnType<typeof useGetLatestMessagesQuery>;
export type GetLatestMessagesLazyQueryHookResult = ReturnType<typeof useGetLatestMessagesLazyQuery>;
export type GetLatestMessagesQueryResult = Apollo.QueryResult<GetLatestMessagesQuery, GetLatestMessagesQueryVariables>;
export const ContractsUserListsDocument = gql`
    query ContractsUserLists($groupId: Int!) {
  getContractsUserLists(groupId: $groupId) {
    count
    type
    data
  }
}
    `;

/**
 * __useContractsUserListsQuery__
 *
 * To run a query within a React component, call `useContractsUserListsQuery` and pass it any options that fit your needs.
 * When your component renders, `useContractsUserListsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useContractsUserListsQuery({
 *   variables: {
 *      groupId: // value for 'groupId'
 *   },
 * });
 */
export function useContractsUserListsQuery(baseOptions: ApolloReactHooks.QueryHookOptions<ContractsUserListsQuery, ContractsUserListsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<ContractsUserListsQuery, ContractsUserListsQueryVariables>(ContractsUserListsDocument, options);
      }
export function useContractsUserListsLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<ContractsUserListsQuery, ContractsUserListsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<ContractsUserListsQuery, ContractsUserListsQueryVariables>(ContractsUserListsDocument, options);
        }
export type ContractsUserListsQueryHookResult = ReturnType<typeof useContractsUserListsQuery>;
export type ContractsUserListsLazyQueryHookResult = ReturnType<typeof useContractsUserListsLazyQuery>;
export type ContractsUserListsQueryResult = Apollo.QueryResult<ContractsUserListsQuery, ContractsUserListsQueryVariables>;
export const DistributionsUserListsDocument = gql`
    query DistributionsUserLists($groupId: Int!) {
  getDistributionsUserLists(groupId: $groupId) {
    count
    type
    data
  }
}
    `;

/**
 * __useDistributionsUserListsQuery__
 *
 * To run a query within a React component, call `useDistributionsUserListsQuery` and pass it any options that fit your needs.
 * When your component renders, `useDistributionsUserListsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useDistributionsUserListsQuery({
 *   variables: {
 *      groupId: // value for 'groupId'
 *   },
 * });
 */
export function useDistributionsUserListsQuery(baseOptions: ApolloReactHooks.QueryHookOptions<DistributionsUserListsQuery, DistributionsUserListsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<DistributionsUserListsQuery, DistributionsUserListsQueryVariables>(DistributionsUserListsDocument, options);
      }
export function useDistributionsUserListsLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<DistributionsUserListsQuery, DistributionsUserListsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<DistributionsUserListsQuery, DistributionsUserListsQueryVariables>(DistributionsUserListsDocument, options);
        }
export type DistributionsUserListsQueryHookResult = ReturnType<typeof useDistributionsUserListsQuery>;
export type DistributionsUserListsLazyQueryHookResult = ReturnType<typeof useDistributionsUserListsLazyQuery>;
export type DistributionsUserListsQueryResult = Apollo.QueryResult<DistributionsUserListsQuery, DistributionsUserListsQueryVariables>;
export const GetUserListInGroupByListTypeDocument = gql`
    query getUserListInGroupByListType($listType: String!, $groupId: Int!, $data: String) {
  getUserListInGroupByListType(
    listType: $listType
    groupId: $groupId
    data: $data
  ) {
    id
    firstName
    lastName
    firstName2
    lastName2
    email
    email2
  }
}
    `;

/**
 * __useGetUserListInGroupByListTypeQuery__
 *
 * To run a query within a React component, call `useGetUserListInGroupByListTypeQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetUserListInGroupByListTypeQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetUserListInGroupByListTypeQuery({
 *   variables: {
 *      listType: // value for 'listType'
 *      groupId: // value for 'groupId'
 *      data: // value for 'data'
 *   },
 * });
 */
export function useGetUserListInGroupByListTypeQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GetUserListInGroupByListTypeQuery, GetUserListInGroupByListTypeQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetUserListInGroupByListTypeQuery, GetUserListInGroupByListTypeQueryVariables>(GetUserListInGroupByListTypeDocument, options);
      }
export function useGetUserListInGroupByListTypeLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetUserListInGroupByListTypeQuery, GetUserListInGroupByListTypeQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetUserListInGroupByListTypeQuery, GetUserListInGroupByListTypeQueryVariables>(GetUserListInGroupByListTypeDocument, options);
        }
export type GetUserListInGroupByListTypeQueryHookResult = ReturnType<typeof useGetUserListInGroupByListTypeQuery>;
export type GetUserListInGroupByListTypeLazyQueryHookResult = ReturnType<typeof useGetUserListInGroupByListTypeLazyQuery>;
export type GetUserListInGroupByListTypeQueryResult = Apollo.QueryResult<GetUserListInGroupByListTypeQuery, GetUserListInGroupByListTypeQueryVariables>;
export const CreateMessageDocument = gql`
    mutation createMessage($input: CreateMessageInput!) {
  createMessage(input: $input) {
    id
  }
}
    `;
export type CreateMessageMutationFn = Apollo.MutationFunction<CreateMessageMutation, CreateMessageMutationVariables>;

/**
 * __useCreateMessageMutation__
 *
 * To run a mutation, you first call `useCreateMessageMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateMessageMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createMessageMutation, { data, loading, error }] = useCreateMessageMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateMessageMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<CreateMessageMutation, CreateMessageMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<CreateMessageMutation, CreateMessageMutationVariables>(CreateMessageDocument, options);
      }
export type CreateMessageMutationHookResult = ReturnType<typeof useCreateMessageMutation>;
export type CreateMessageMutationResult = Apollo.MutationResult<CreateMessageMutation>;
export type CreateMessageMutationOptions = Apollo.BaseMutationOptions<CreateMessageMutation, CreateMessageMutationVariables>;
export const GetMessagesForGroupDocument = gql`
    query GetMessagesForGroup($groupId: Int!) {
  getMessagesForGroup(groupId: $groupId) {
    id
    title
    date
  }
}
    `;

/**
 * __useGetMessagesForGroupQuery__
 *
 * To run a query within a React component, call `useGetMessagesForGroupQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetMessagesForGroupQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetMessagesForGroupQuery({
 *   variables: {
 *      groupId: // value for 'groupId'
 *   },
 * });
 */
export function useGetMessagesForGroupQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GetMessagesForGroupQuery, GetMessagesForGroupQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetMessagesForGroupQuery, GetMessagesForGroupQueryVariables>(GetMessagesForGroupDocument, options);
      }
export function useGetMessagesForGroupLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetMessagesForGroupQuery, GetMessagesForGroupQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetMessagesForGroupQuery, GetMessagesForGroupQueryVariables>(GetMessagesForGroupDocument, options);
        }
export type GetMessagesForGroupQueryHookResult = ReturnType<typeof useGetMessagesForGroupQuery>;
export type GetMessagesForGroupLazyQueryHookResult = ReturnType<typeof useGetMessagesForGroupLazyQuery>;
export type GetMessagesForGroupQueryResult = Apollo.QueryResult<GetMessagesForGroupQuery, GetMessagesForGroupQueryVariables>;
export const GetUserMessagesForGroupDocument = gql`
    query GetUserMessagesForGroup($groupId: Int!) {
  getUserMessagesForGroup(groupId: $groupId) {
    id
    title
    date
  }
}
    `;

/**
 * __useGetUserMessagesForGroupQuery__
 *
 * To run a query within a React component, call `useGetUserMessagesForGroupQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetUserMessagesForGroupQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetUserMessagesForGroupQuery({
 *   variables: {
 *      groupId: // value for 'groupId'
 *   },
 * });
 */
export function useGetUserMessagesForGroupQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GetUserMessagesForGroupQuery, GetUserMessagesForGroupQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetUserMessagesForGroupQuery, GetUserMessagesForGroupQueryVariables>(GetUserMessagesForGroupDocument, options);
      }
export function useGetUserMessagesForGroupLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetUserMessagesForGroupQuery, GetUserMessagesForGroupQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetUserMessagesForGroupQuery, GetUserMessagesForGroupQueryVariables>(GetUserMessagesForGroupDocument, options);
        }
export type GetUserMessagesForGroupQueryHookResult = ReturnType<typeof useGetUserMessagesForGroupQuery>;
export type GetUserMessagesForGroupLazyQueryHookResult = ReturnType<typeof useGetUserMessagesForGroupLazyQuery>;
export type GetUserMessagesForGroupQueryResult = Apollo.QueryResult<GetUserMessagesForGroupQuery, GetUserMessagesForGroupQueryVariables>;
export const GetMessageByIdDocument = gql`
    query GetMessageById($id: Int!) {
  message(id: $id) {
    id
    title
    date
    recipientListId
    sender {
      id
      firstName
      lastName
    }
    slateContent
    recipients
    attachments {
      ... on EmbeddedImageAttachment {
        cid
        content
        contentType
        filename
      }
      ... on OtherAttachment {
        fileName
        fileContent: content
        contentType
        encoding
      }
    }
  }
}
    `;

/**
 * __useGetMessageByIdQuery__
 *
 * To run a query within a React component, call `useGetMessageByIdQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetMessageByIdQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetMessageByIdQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useGetMessageByIdQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GetMessageByIdQuery, GetMessageByIdQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetMessageByIdQuery, GetMessageByIdQueryVariables>(GetMessageByIdDocument, options);
      }
export function useGetMessageByIdLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetMessageByIdQuery, GetMessageByIdQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetMessageByIdQuery, GetMessageByIdQueryVariables>(GetMessageByIdDocument, options);
        }
export type GetMessageByIdQueryHookResult = ReturnType<typeof useGetMessageByIdQuery>;
export type GetMessageByIdLazyQueryHookResult = ReturnType<typeof useGetMessageByIdLazyQuery>;
export type GetMessageByIdQueryResult = Apollo.QueryResult<GetMessageByIdQuery, GetMessageByIdQueryVariables>;
export const GetActiveCatalogsPicturesDocument = gql`
    query getActiveCatalogsPictures($groupId: Int!) {
  getActiveCatalogs(groupId: $groupId) {
    id
    vendor {
      id
      name
      image
    }
  }
}
    `;

/**
 * __useGetActiveCatalogsPicturesQuery__
 *
 * To run a query within a React component, call `useGetActiveCatalogsPicturesQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetActiveCatalogsPicturesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetActiveCatalogsPicturesQuery({
 *   variables: {
 *      groupId: // value for 'groupId'
 *   },
 * });
 */
export function useGetActiveCatalogsPicturesQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GetActiveCatalogsPicturesQuery, GetActiveCatalogsPicturesQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetActiveCatalogsPicturesQuery, GetActiveCatalogsPicturesQueryVariables>(GetActiveCatalogsPicturesDocument, options);
      }
export function useGetActiveCatalogsPicturesLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetActiveCatalogsPicturesQuery, GetActiveCatalogsPicturesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetActiveCatalogsPicturesQuery, GetActiveCatalogsPicturesQueryVariables>(GetActiveCatalogsPicturesDocument, options);
        }
export type GetActiveCatalogsPicturesQueryHookResult = ReturnType<typeof useGetActiveCatalogsPicturesQuery>;
export type GetActiveCatalogsPicturesLazyQueryHookResult = ReturnType<typeof useGetActiveCatalogsPicturesLazyQuery>;
export type GetActiveCatalogsPicturesQueryResult = Apollo.QueryResult<GetActiveCatalogsPicturesQuery, GetActiveCatalogsPicturesQueryVariables>;
export const GetActiveVendorsFromGroupDocument = gql`
    query getActiveVendorsFromGroup($groupId: Int!) {
  getActiveVendorsFromGroup(groupId: $groupId) {
    id
    name
    email
    id
  }
}
    `;

/**
 * __useGetActiveVendorsFromGroupQuery__
 *
 * To run a query within a React component, call `useGetActiveVendorsFromGroupQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetActiveVendorsFromGroupQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetActiveVendorsFromGroupQuery({
 *   variables: {
 *      groupId: // value for 'groupId'
 *   },
 * });
 */
export function useGetActiveVendorsFromGroupQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GetActiveVendorsFromGroupQuery, GetActiveVendorsFromGroupQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetActiveVendorsFromGroupQuery, GetActiveVendorsFromGroupQueryVariables>(GetActiveVendorsFromGroupDocument, options);
      }
export function useGetActiveVendorsFromGroupLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetActiveVendorsFromGroupQuery, GetActiveVendorsFromGroupQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetActiveVendorsFromGroupQuery, GetActiveVendorsFromGroupQueryVariables>(GetActiveVendorsFromGroupDocument, options);
        }
export type GetActiveVendorsFromGroupQueryHookResult = ReturnType<typeof useGetActiveVendorsFromGroupQuery>;
export type GetActiveVendorsFromGroupLazyQueryHookResult = ReturnType<typeof useGetActiveVendorsFromGroupLazyQuery>;
export type GetActiveVendorsFromGroupQueryResult = Apollo.QueryResult<GetActiveVendorsFromGroupQuery, GetActiveVendorsFromGroupQueryVariables>;
export const MyContractsDocument = gql`
    query MyContracts($groupId: Int!) {
  me {
    id
    ...NotificationsUser
  }
  myContracts(groupId: $groupId) {
    userId
    balance
    membership {
      isValid
      periodName
    }
    rights {
      right
      catalogId
      catalogName
    }
    contracts {
      ...MyContractFields
    }
  }
}
    ${NotificationsUserFragmentDoc}
${MyContractFieldsFragmentDoc}`;

/**
 * __useMyContractsQuery__
 *
 * To run a query within a React component, call `useMyContractsQuery` and pass it any options that fit your needs.
 * When your component renders, `useMyContractsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useMyContractsQuery({
 *   variables: {
 *      groupId: // value for 'groupId'
 *   },
 * });
 */
export function useMyContractsQuery(baseOptions: ApolloReactHooks.QueryHookOptions<MyContractsQuery, MyContractsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<MyContractsQuery, MyContractsQueryVariables>(MyContractsDocument, options);
      }
export function useMyContractsLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<MyContractsQuery, MyContractsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<MyContractsQuery, MyContractsQueryVariables>(MyContractsDocument, options);
        }
export type MyContractsQueryHookResult = ReturnType<typeof useMyContractsQuery>;
export type MyContractsLazyQueryHookResult = ReturnType<typeof useMyContractsLazyQuery>;
export type MyContractsQueryResult = Apollo.QueryResult<MyContractsQuery, MyContractsQueryVariables>;
export const MemberContractsDocument = gql`
    query MemberContracts($groupId: Int!, $userId: Int!) {
  memberContracts(groupId: $groupId, userId: $userId) {
    ...MyContractFields
  }
}
    ${MyContractFieldsFragmentDoc}`;

/**
 * __useMemberContractsQuery__
 *
 * To run a query within a React component, call `useMemberContractsQuery` and pass it any options that fit your needs.
 * When your component renders, `useMemberContractsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useMemberContractsQuery({
 *   variables: {
 *      groupId: // value for 'groupId'
 *      userId: // value for 'userId'
 *   },
 * });
 */
export function useMemberContractsQuery(baseOptions: ApolloReactHooks.QueryHookOptions<MemberContractsQuery, MemberContractsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<MemberContractsQuery, MemberContractsQueryVariables>(MemberContractsDocument, options);
      }
export function useMemberContractsLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<MemberContractsQuery, MemberContractsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<MemberContractsQuery, MemberContractsQueryVariables>(MemberContractsDocument, options);
        }
export type MemberContractsQueryHookResult = ReturnType<typeof useMemberContractsQuery>;
export type MemberContractsLazyQueryHookResult = ReturnType<typeof useMemberContractsLazyQuery>;
export type MemberContractsQueryResult = Apollo.QueryResult<MemberContractsQuery, MemberContractsQueryVariables>;
export const EndedContractsDocument = gql`
    query EndedContracts($groupId: Int!, $userId: Int!, $page: Int!, $onlyUnbalanced: Boolean!) {
  endedContracts(
    groupId: $groupId
    userId: $userId
    page: $page
    onlyUnbalanced: $onlyUnbalanced
  ) {
    total
    pageSize
    contracts {
      ...MyContractFields
    }
  }
}
    ${MyContractFieldsFragmentDoc}`;

/**
 * __useEndedContractsQuery__
 *
 * To run a query within a React component, call `useEndedContractsQuery` and pass it any options that fit your needs.
 * When your component renders, `useEndedContractsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useEndedContractsQuery({
 *   variables: {
 *      groupId: // value for 'groupId'
 *      userId: // value for 'userId'
 *      page: // value for 'page'
 *      onlyUnbalanced: // value for 'onlyUnbalanced'
 *   },
 * });
 */
export function useEndedContractsQuery(baseOptions: ApolloReactHooks.QueryHookOptions<EndedContractsQuery, EndedContractsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<EndedContractsQuery, EndedContractsQueryVariables>(EndedContractsDocument, options);
      }
export function useEndedContractsLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<EndedContractsQuery, EndedContractsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<EndedContractsQuery, EndedContractsQueryVariables>(EndedContractsDocument, options);
        }
export type EndedContractsQueryHookResult = ReturnType<typeof useEndedContractsQuery>;
export type EndedContractsLazyQueryHookResult = ReturnType<typeof useEndedContractsLazyQuery>;
export type EndedContractsQueryResult = Apollo.QueryResult<EndedContractsQuery, EndedContractsQueryVariables>;
export const SubscriptionContractDocument = gql`
    query SubscriptionContract($subscriptionId: Int!) {
  subscriptionContract(subscriptionId: $subscriptionId) {
    fileName
    contentBase64
  }
}
    `;

/**
 * __useSubscriptionContractQuery__
 *
 * To run a query within a React component, call `useSubscriptionContractQuery` and pass it any options that fit your needs.
 * When your component renders, `useSubscriptionContractQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSubscriptionContractQuery({
 *   variables: {
 *      subscriptionId: // value for 'subscriptionId'
 *   },
 * });
 */
export function useSubscriptionContractQuery(baseOptions: ApolloReactHooks.QueryHookOptions<SubscriptionContractQuery, SubscriptionContractQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<SubscriptionContractQuery, SubscriptionContractQueryVariables>(SubscriptionContractDocument, options);
      }
export function useSubscriptionContractLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<SubscriptionContractQuery, SubscriptionContractQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<SubscriptionContractQuery, SubscriptionContractQueryVariables>(SubscriptionContractDocument, options);
        }
export type SubscriptionContractQueryHookResult = ReturnType<typeof useSubscriptionContractQuery>;
export type SubscriptionContractLazyQueryHookResult = ReturnType<typeof useSubscriptionContractLazyQuery>;
export type SubscriptionContractQueryResult = Apollo.QueryResult<SubscriptionContractQuery, SubscriptionContractQueryVariables>;
export const SubscriptionPaymentsDocument = gql`
    query SubscriptionPayments($subscriptionId: Int!) {
  subscriptionPayments(subscriptionId: $subscriptionId) {
    subscriptionId
    catalogId
    catalogName
    vendorName
    isSplit
    shares {
      userId
      user {
        firstName
        lastName
      }
      ordersTotal
      balance
      canTransferBalance
      payments {
        id
        date
        label
        type
        amount
      }
    }
  }
}
    `;

/**
 * __useSubscriptionPaymentsQuery__
 *
 * To run a query within a React component, call `useSubscriptionPaymentsQuery` and pass it any options that fit your needs.
 * When your component renders, `useSubscriptionPaymentsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSubscriptionPaymentsQuery({
 *   variables: {
 *      subscriptionId: // value for 'subscriptionId'
 *   },
 * });
 */
export function useSubscriptionPaymentsQuery(baseOptions: ApolloReactHooks.QueryHookOptions<SubscriptionPaymentsQuery, SubscriptionPaymentsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<SubscriptionPaymentsQuery, SubscriptionPaymentsQueryVariables>(SubscriptionPaymentsDocument, options);
      }
export function useSubscriptionPaymentsLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<SubscriptionPaymentsQuery, SubscriptionPaymentsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<SubscriptionPaymentsQuery, SubscriptionPaymentsQueryVariables>(SubscriptionPaymentsDocument, options);
        }
export type SubscriptionPaymentsQueryHookResult = ReturnType<typeof useSubscriptionPaymentsQuery>;
export type SubscriptionPaymentsLazyQueryHookResult = ReturnType<typeof useSubscriptionPaymentsLazyQuery>;
export type SubscriptionPaymentsQueryResult = Apollo.QueryResult<SubscriptionPaymentsQuery, SubscriptionPaymentsQueryVariables>;
export const UnsettledCatalogsDocument = gql`
    query UnsettledCatalogs($groupId: Int!) {
  unsettledCatalogs(groupId: $groupId) {
    id
    name
    vendorName
    startDate
    endDate
    balance
    subscriptions {
      subscriptionId
      userId
      user {
        firstName
        lastName
      }
      user2 {
        firstName
        lastName
      }
      balance
    }
  }
}
    `;

/**
 * __useUnsettledCatalogsQuery__
 *
 * To run a query within a React component, call `useUnsettledCatalogsQuery` and pass it any options that fit your needs.
 * When your component renders, `useUnsettledCatalogsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useUnsettledCatalogsQuery({
 *   variables: {
 *      groupId: // value for 'groupId'
 *   },
 * });
 */
export function useUnsettledCatalogsQuery(baseOptions: ApolloReactHooks.QueryHookOptions<UnsettledCatalogsQuery, UnsettledCatalogsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<UnsettledCatalogsQuery, UnsettledCatalogsQueryVariables>(UnsettledCatalogsDocument, options);
      }
export function useUnsettledCatalogsLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<UnsettledCatalogsQuery, UnsettledCatalogsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<UnsettledCatalogsQuery, UnsettledCatalogsQueryVariables>(UnsettledCatalogsDocument, options);
        }
export type UnsettledCatalogsQueryHookResult = ReturnType<typeof useUnsettledCatalogsQuery>;
export type UnsettledCatalogsLazyQueryHookResult = ReturnType<typeof useUnsettledCatalogsLazyQuery>;
export type UnsettledCatalogsQueryResult = Apollo.QueryResult<UnsettledCatalogsQuery, UnsettledCatalogsQueryVariables>;
export const DeleteAccountDocument = gql`
    mutation DeleteAccount($userId: Int!, $password: String!) {
  deleteAccount(userId: $userId, password: $password)
}
    `;
export type DeleteAccountMutationFn = Apollo.MutationFunction<DeleteAccountMutation, DeleteAccountMutationVariables>;

/**
 * __useDeleteAccountMutation__
 *
 * To run a mutation, you first call `useDeleteAccountMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useDeleteAccountMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [deleteAccountMutation, { data, loading, error }] = useDeleteAccountMutation({
 *   variables: {
 *      userId: // value for 'userId'
 *      password: // value for 'password'
 *   },
 * });
 */
export function useDeleteAccountMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<DeleteAccountMutation, DeleteAccountMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<DeleteAccountMutation, DeleteAccountMutationVariables>(DeleteAccountDocument, options);
      }
export type DeleteAccountMutationHookResult = ReturnType<typeof useDeleteAccountMutation>;
export type DeleteAccountMutationResult = Apollo.MutationResult<DeleteAccountMutation>;
export type DeleteAccountMutationOptions = Apollo.BaseMutationOptions<DeleteAccountMutation, DeleteAccountMutationVariables>;
export const GetUserFromControlKeyDocument = gql`
    query getUserFromControlKey($id: Int!, $controlKey: String!, $groupId: Int) {
  getUserFromControlKey(id: $id, controlKey: $controlKey, groupId: $groupId) {
    ...ControlKeyUserInfos
  }
}
    ${ControlKeyUserInfosFragmentDoc}`;

/**
 * __useGetUserFromControlKeyQuery__
 *
 * To run a query within a React component, call `useGetUserFromControlKeyQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetUserFromControlKeyQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetUserFromControlKeyQuery({
 *   variables: {
 *      id: // value for 'id'
 *      controlKey: // value for 'controlKey'
 *      groupId: // value for 'groupId'
 *   },
 * });
 */
export function useGetUserFromControlKeyQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GetUserFromControlKeyQuery, GetUserFromControlKeyQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetUserFromControlKeyQuery, GetUserFromControlKeyQueryVariables>(GetUserFromControlKeyDocument, options);
      }
export function useGetUserFromControlKeyLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetUserFromControlKeyQuery, GetUserFromControlKeyQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetUserFromControlKeyQuery, GetUserFromControlKeyQueryVariables>(GetUserFromControlKeyDocument, options);
        }
export type GetUserFromControlKeyQueryHookResult = ReturnType<typeof useGetUserFromControlKeyQuery>;
export type GetUserFromControlKeyLazyQueryHookResult = ReturnType<typeof useGetUserFromControlKeyLazyQuery>;
export type GetUserFromControlKeyQueryResult = Apollo.QueryResult<GetUserFromControlKeyQuery, GetUserFromControlKeyQueryVariables>;
export const UpdateUserNotificationsByControlKeyDocument = gql`
    mutation UpdateUserNotificationsByControlKey($input: UpdateUserNotificationsInput!, $controlKey: String!) {
  updateUserNotificationsByControlKey(input: $input, controlKey: $controlKey) {
    ...ControlKeyUserInfos
  }
}
    ${ControlKeyUserInfosFragmentDoc}`;
export type UpdateUserNotificationsByControlKeyMutationFn = Apollo.MutationFunction<UpdateUserNotificationsByControlKeyMutation, UpdateUserNotificationsByControlKeyMutationVariables>;

/**
 * __useUpdateUserNotificationsByControlKeyMutation__
 *
 * To run a mutation, you first call `useUpdateUserNotificationsByControlKeyMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateUserNotificationsByControlKeyMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateUserNotificationsByControlKeyMutation, { data, loading, error }] = useUpdateUserNotificationsByControlKeyMutation({
 *   variables: {
 *      input: // value for 'input'
 *      controlKey: // value for 'controlKey'
 *   },
 * });
 */
export function useUpdateUserNotificationsByControlKeyMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<UpdateUserNotificationsByControlKeyMutation, UpdateUserNotificationsByControlKeyMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<UpdateUserNotificationsByControlKeyMutation, UpdateUserNotificationsByControlKeyMutationVariables>(UpdateUserNotificationsByControlKeyDocument, options);
      }
export type UpdateUserNotificationsByControlKeyMutationHookResult = ReturnType<typeof useUpdateUserNotificationsByControlKeyMutation>;
export type UpdateUserNotificationsByControlKeyMutationResult = Apollo.MutationResult<UpdateUserNotificationsByControlKeyMutation>;
export type UpdateUserNotificationsByControlKeyMutationOptions = Apollo.BaseMutationOptions<UpdateUserNotificationsByControlKeyMutation, UpdateUserNotificationsByControlKeyMutationVariables>;
export const UserAccountDocument = gql`
    query UserAccount {
  me {
    ...BaseUser
    birthDate
    nationality
    ...ContactUser
    ...PartnerUser
    ...NotificationsUser
  }
  myGroups {
    id
    name
    hasAddressRequired
    hasPhoneRequired
  }
}
    ${BaseUserFragmentDoc}
${ContactUserFragmentDoc}
${PartnerUserFragmentDoc}
${NotificationsUserFragmentDoc}`;

/**
 * __useUserAccountQuery__
 *
 * To run a query within a React component, call `useUserAccountQuery` and pass it any options that fit your needs.
 * When your component renders, `useUserAccountQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useUserAccountQuery({
 *   variables: {
 *   },
 * });
 */
export function useUserAccountQuery(baseOptions?: ApolloReactHooks.QueryHookOptions<UserAccountQuery, UserAccountQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<UserAccountQuery, UserAccountQueryVariables>(UserAccountDocument, options);
      }
export function useUserAccountLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<UserAccountQuery, UserAccountQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<UserAccountQuery, UserAccountQueryVariables>(UserAccountDocument, options);
        }
export type UserAccountQueryHookResult = ReturnType<typeof useUserAccountQuery>;
export type UserAccountLazyQueryHookResult = ReturnType<typeof useUserAccountLazyQuery>;
export type UserAccountQueryResult = Apollo.QueryResult<UserAccountQuery, UserAccountQueryVariables>;
export const UpdateUserDocument = gql`
    mutation UpdateUser($input: UpdateUserInput!) {
  updateUser(input: $input) {
    ... on User {
      ...BaseUser
      birthDate
      nationality
      ...ContactUser
      ...PartnerUser
      ...NotificationsUser
    }
    ... on MailAlreadyInUseError {
      __typename
    }
  }
}
    ${BaseUserFragmentDoc}
${ContactUserFragmentDoc}
${PartnerUserFragmentDoc}
${NotificationsUserFragmentDoc}`;
export type UpdateUserMutationFn = Apollo.MutationFunction<UpdateUserMutation, UpdateUserMutationVariables>;

/**
 * __useUpdateUserMutation__
 *
 * To run a mutation, you first call `useUpdateUserMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateUserMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateUserMutation, { data, loading, error }] = useUpdateUserMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateUserMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<UpdateUserMutation, UpdateUserMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<UpdateUserMutation, UpdateUserMutationVariables>(UpdateUserDocument, options);
      }
export type UpdateUserMutationHookResult = ReturnType<typeof useUpdateUserMutation>;
export type UpdateUserMutationResult = Apollo.MutationResult<UpdateUserMutation>;
export type UpdateUserMutationOptions = Apollo.BaseMutationOptions<UpdateUserMutation, UpdateUserMutationVariables>;
export const UpdateUserNotificationsDocument = gql`
    mutation UpdateUserNotifications($input: UpdateUserNotificationsInput!) {
  updateUserNotifications(input: $input) {
    ... on User {
      ...BaseUser
      birthDate
      nationality
      ...ContactUser
      ...PartnerUser
      ...NotificationsUser
    }
  }
}
    ${BaseUserFragmentDoc}
${ContactUserFragmentDoc}
${PartnerUserFragmentDoc}
${NotificationsUserFragmentDoc}`;
export type UpdateUserNotificationsMutationFn = Apollo.MutationFunction<UpdateUserNotificationsMutation, UpdateUserNotificationsMutationVariables>;

/**
 * __useUpdateUserNotificationsMutation__
 *
 * To run a mutation, you first call `useUpdateUserNotificationsMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateUserNotificationsMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateUserNotificationsMutation, { data, loading, error }] = useUpdateUserNotificationsMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateUserNotificationsMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<UpdateUserNotificationsMutation, UpdateUserNotificationsMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<UpdateUserNotificationsMutation, UpdateUserNotificationsMutationVariables>(UpdateUserNotificationsDocument, options);
      }
export type UpdateUserNotificationsMutationHookResult = ReturnType<typeof useUpdateUserNotificationsMutation>;
export type UpdateUserNotificationsMutationResult = Apollo.MutationResult<UpdateUserNotificationsMutation>;
export type UpdateUserNotificationsMutationOptions = Apollo.BaseMutationOptions<UpdateUserNotificationsMutation, UpdateUserNotificationsMutationVariables>;
export const QuitGroupDocument = gql`
    mutation quitGroup($groupId: Int!) {
  quitGroup(groupId: $groupId) {
    userId
    groupId
  }
}
    `;
export type QuitGroupMutationFn = Apollo.MutationFunction<QuitGroupMutation, QuitGroupMutationVariables>;

/**
 * __useQuitGroupMutation__
 *
 * To run a mutation, you first call `useQuitGroupMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useQuitGroupMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [quitGroupMutation, { data, loading, error }] = useQuitGroupMutation({
 *   variables: {
 *      groupId: // value for 'groupId'
 *   },
 * });
 */
export function useQuitGroupMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<QuitGroupMutation, QuitGroupMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<QuitGroupMutation, QuitGroupMutationVariables>(QuitGroupDocument, options);
      }
export type QuitGroupMutationHookResult = ReturnType<typeof useQuitGroupMutation>;
export type QuitGroupMutationResult = Apollo.MutationResult<QuitGroupMutation>;
export type QuitGroupMutationOptions = Apollo.BaseMutationOptions<QuitGroupMutation, QuitGroupMutationVariables>;
export const QuitGroupByControlKeyDocument = gql`
    mutation quitGroupByControlKey($userId: Int!, $groupId: Int!, $controlKey: String!) {
  quitGroupByControlKey(
    groupId: $groupId
    userId: $userId
    controlKey: $controlKey
  ) {
    userId
    groupId
  }
}
    `;
export type QuitGroupByControlKeyMutationFn = Apollo.MutationFunction<QuitGroupByControlKeyMutation, QuitGroupByControlKeyMutationVariables>;

/**
 * __useQuitGroupByControlKeyMutation__
 *
 * To run a mutation, you first call `useQuitGroupByControlKeyMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useQuitGroupByControlKeyMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [quitGroupByControlKeyMutation, { data, loading, error }] = useQuitGroupByControlKeyMutation({
 *   variables: {
 *      userId: // value for 'userId'
 *      groupId: // value for 'groupId'
 *      controlKey: // value for 'controlKey'
 *   },
 * });
 */
export function useQuitGroupByControlKeyMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<QuitGroupByControlKeyMutation, QuitGroupByControlKeyMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<QuitGroupByControlKeyMutation, QuitGroupByControlKeyMutationVariables>(QuitGroupByControlKeyDocument, options);
      }
export type QuitGroupByControlKeyMutationHookResult = ReturnType<typeof useQuitGroupByControlKeyMutation>;
export type QuitGroupByControlKeyMutationResult = Apollo.MutationResult<QuitGroupByControlKeyMutation>;
export type QuitGroupByControlKeyMutationOptions = Apollo.BaseMutationOptions<QuitGroupByControlKeyMutation, QuitGroupByControlKeyMutationVariables>;
export const CreateVendorDocument = gql`
    mutation CreateVendor($groupId: Int!, $input: CreateVendorInput!) {
  createVendor(groupId: $groupId, input: $input) {
    vendorId
    duplicate {
      field
      vendor {
        id
        name
        city
        zipCode
        disabled
      }
    }
    addressProblem
  }
}
    `;
export type CreateVendorMutationFn = Apollo.MutationFunction<CreateVendorMutation, CreateVendorMutationVariables>;

/**
 * __useCreateVendorMutation__
 *
 * To run a mutation, you first call `useCreateVendorMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateVendorMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createVendorMutation, { data, loading, error }] = useCreateVendorMutation({
 *   variables: {
 *      groupId: // value for 'groupId'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateVendorMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<CreateVendorMutation, CreateVendorMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<CreateVendorMutation, CreateVendorMutationVariables>(CreateVendorDocument, options);
      }
export type CreateVendorMutationHookResult = ReturnType<typeof useCreateVendorMutation>;
export type CreateVendorMutationResult = Apollo.MutationResult<CreateVendorMutation>;
export type CreateVendorMutationOptions = Apollo.BaseMutationOptions<CreateVendorMutation, CreateVendorMutationVariables>;
export const GetClaimableVendorsDocument = gql`
    query GetClaimableVendors {
  getClaimableVendors {
    id
    name
    email
    phone
    city
    zipCode
    companyNumber
    image
    disabled
    activeCatalogs {
      id
      name
      startDate
      endDate
      group {
        id
        name
      }
      subscriptionsCount
    }
    allCatalogs {
      id
      name
      startDate
      endDate
      group {
        id
        name
      }
      subscriptionsCount
    }
  }
}
    `;

/**
 * __useGetClaimableVendorsQuery__
 *
 * To run a query within a React component, call `useGetClaimableVendorsQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetClaimableVendorsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetClaimableVendorsQuery({
 *   variables: {
 *   },
 * });
 */
export function useGetClaimableVendorsQuery(baseOptions?: ApolloReactHooks.QueryHookOptions<GetClaimableVendorsQuery, GetClaimableVendorsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetClaimableVendorsQuery, GetClaimableVendorsQueryVariables>(GetClaimableVendorsDocument, options);
      }
export function useGetClaimableVendorsLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetClaimableVendorsQuery, GetClaimableVendorsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetClaimableVendorsQuery, GetClaimableVendorsQueryVariables>(GetClaimableVendorsDocument, options);
        }
export type GetClaimableVendorsQueryHookResult = ReturnType<typeof useGetClaimableVendorsQuery>;
export type GetClaimableVendorsLazyQueryHookResult = ReturnType<typeof useGetClaimableVendorsLazyQuery>;
export type GetClaimableVendorsQueryResult = Apollo.QueryResult<GetClaimableVendorsQuery, GetClaimableVendorsQueryVariables>;
export const GetVendorsByUserIdDocument = gql`
    query GetVendorsByUserId($userId: Int!) {
  getVendorsByUserId(userId: $userId) {
    id
    name
    email
    phone
    city
    zipCode
    companyNumber
    image
    disabled
    activeCatalogs {
      id
      name
      startDate
      endDate
      group {
        id
        name
      }
      subscriptionsCount
    }
  }
}
    `;

/**
 * __useGetVendorsByUserIdQuery__
 *
 * To run a query within a React component, call `useGetVendorsByUserIdQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetVendorsByUserIdQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetVendorsByUserIdQuery({
 *   variables: {
 *      userId: // value for 'userId'
 *   },
 * });
 */
export function useGetVendorsByUserIdQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GetVendorsByUserIdQuery, GetVendorsByUserIdQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetVendorsByUserIdQuery, GetVendorsByUserIdQueryVariables>(GetVendorsByUserIdDocument, options);
      }
export function useGetVendorsByUserIdLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetVendorsByUserIdQuery, GetVendorsByUserIdQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetVendorsByUserIdQuery, GetVendorsByUserIdQueryVariables>(GetVendorsByUserIdDocument, options);
        }
export type GetVendorsByUserIdQueryHookResult = ReturnType<typeof useGetVendorsByUserIdQuery>;
export type GetVendorsByUserIdLazyQueryHookResult = ReturnType<typeof useGetVendorsByUserIdLazyQuery>;
export type GetVendorsByUserIdQueryResult = Apollo.QueryResult<GetVendorsByUserIdQuery, GetVendorsByUserIdQueryVariables>;
export const GetDefaultVendorByUserIdDocument = gql`
    query GetDefaultVendorByUserId($userId: Int!) {
  getDefaultVendorByUserId(userId: $userId) {
    id
    name
    email
    phone
    city
    zipCode
    companyNumber
    image
    disabled
    activeCatalogs {
      id
      name
      startDate
      endDate
      group {
        id
        name
      }
      subscriptionsCount
    }
  }
}
    `;

/**
 * __useGetDefaultVendorByUserIdQuery__
 *
 * To run a query within a React component, call `useGetDefaultVendorByUserIdQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetDefaultVendorByUserIdQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetDefaultVendorByUserIdQuery({
 *   variables: {
 *      userId: // value for 'userId'
 *   },
 * });
 */
export function useGetDefaultVendorByUserIdQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GetDefaultVendorByUserIdQuery, GetDefaultVendorByUserIdQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetDefaultVendorByUserIdQuery, GetDefaultVendorByUserIdQueryVariables>(GetDefaultVendorByUserIdDocument, options);
      }
export function useGetDefaultVendorByUserIdLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetDefaultVendorByUserIdQuery, GetDefaultVendorByUserIdQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetDefaultVendorByUserIdQuery, GetDefaultVendorByUserIdQueryVariables>(GetDefaultVendorByUserIdDocument, options);
        }
export type GetDefaultVendorByUserIdQueryHookResult = ReturnType<typeof useGetDefaultVendorByUserIdQuery>;
export type GetDefaultVendorByUserIdLazyQueryHookResult = ReturnType<typeof useGetDefaultVendorByUserIdLazyQuery>;
export type GetDefaultVendorByUserIdQueryResult = Apollo.QueryResult<GetDefaultVendorByUserIdQuery, GetDefaultVendorByUserIdQueryVariables>;
export const HasVendorsByUserIdDocument = gql`
    query HasVendorsByUserId($userId: Int!) {
  hasVendorsByUserId(userId: $userId)
}
    `;

/**
 * __useHasVendorsByUserIdQuery__
 *
 * To run a query within a React component, call `useHasVendorsByUserIdQuery` and pass it any options that fit your needs.
 * When your component renders, `useHasVendorsByUserIdQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useHasVendorsByUserIdQuery({
 *   variables: {
 *      userId: // value for 'userId'
 *   },
 * });
 */
export function useHasVendorsByUserIdQuery(baseOptions: ApolloReactHooks.QueryHookOptions<HasVendorsByUserIdQuery, HasVendorsByUserIdQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<HasVendorsByUserIdQuery, HasVendorsByUserIdQueryVariables>(HasVendorsByUserIdDocument, options);
      }
export function useHasVendorsByUserIdLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<HasVendorsByUserIdQuery, HasVendorsByUserIdQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<HasVendorsByUserIdQuery, HasVendorsByUserIdQueryVariables>(HasVendorsByUserIdDocument, options);
        }
export type HasVendorsByUserIdQueryHookResult = ReturnType<typeof useHasVendorsByUserIdQuery>;
export type HasVendorsByUserIdLazyQueryHookResult = ReturnType<typeof useHasVendorsByUserIdLazyQuery>;
export type HasVendorsByUserIdQueryResult = Apollo.QueryResult<HasVendorsByUserIdQuery, HasVendorsByUserIdQueryVariables>;
export const GetNextVendorDistributionsDocument = gql`
    query GetNextVendorDistributions($vendorId: Int!) {
  vendor(id: $vendorId) {
    id
    nextDistributions {
      group {
        id
        name
      }
      distributions {
        id
        date
        catalog {
          id
          name
          group {
            id
          }
        }
        orderEndDate
        orderStartDate
        place {
          id
          name
          address1
          city
          zipCode
          lng
          lat
        }
        userOrders {
          id
          quantity
          productPrice
          product {
            id
            name
            qt
            unitType
            bulk
            variablePrice
          }
          userId
          distributionId
          subscriptionId
        }
        multiDistrib {
          id
          distribStartDate
          distribEndDate
        }
        end
      }
    }
  }
}
    `;

/**
 * __useGetNextVendorDistributionsQuery__
 *
 * To run a query within a React component, call `useGetNextVendorDistributionsQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetNextVendorDistributionsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetNextVendorDistributionsQuery({
 *   variables: {
 *      vendorId: // value for 'vendorId'
 *   },
 * });
 */
export function useGetNextVendorDistributionsQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GetNextVendorDistributionsQuery, GetNextVendorDistributionsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetNextVendorDistributionsQuery, GetNextVendorDistributionsQueryVariables>(GetNextVendorDistributionsDocument, options);
      }
export function useGetNextVendorDistributionsLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetNextVendorDistributionsQuery, GetNextVendorDistributionsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetNextVendorDistributionsQuery, GetNextVendorDistributionsQueryVariables>(GetNextVendorDistributionsDocument, options);
        }
export type GetNextVendorDistributionsQueryHookResult = ReturnType<typeof useGetNextVendorDistributionsQuery>;
export type GetNextVendorDistributionsLazyQueryHookResult = ReturnType<typeof useGetNextVendorDistributionsLazyQuery>;
export type GetNextVendorDistributionsQueryResult = Apollo.QueryResult<GetNextVendorDistributionsQuery, GetNextVendorDistributionsQueryVariables>;
export const GetVendorDistributionsCsvDocument = gql`
    query GetVendorDistributionsCsv($vendorId: Int!, $fromDate: DateTime) {
  vendor(id: $vendorId) {
    id
    allCatalogs {
      id
      name
      group {
        id
        name
      }
      products {
        id
        name
        active
      }
    }
    allDistributions(fromDate: $fromDate) {
      group {
        id
      }
      distributions {
        id
        date
        catalog {
          id
        }
        userOrders {
          quantity
          product {
            id
          }
        }
      }
    }
  }
}
    `;

/**
 * __useGetVendorDistributionsCsvQuery__
 *
 * To run a query within a React component, call `useGetVendorDistributionsCsvQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetVendorDistributionsCsvQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetVendorDistributionsCsvQuery({
 *   variables: {
 *      vendorId: // value for 'vendorId'
 *      fromDate: // value for 'fromDate'
 *   },
 * });
 */
export function useGetVendorDistributionsCsvQuery(baseOptions: ApolloReactHooks.QueryHookOptions<GetVendorDistributionsCsvQuery, GetVendorDistributionsCsvQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetVendorDistributionsCsvQuery, GetVendorDistributionsCsvQueryVariables>(GetVendorDistributionsCsvDocument, options);
      }
export function useGetVendorDistributionsCsvLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetVendorDistributionsCsvQuery, GetVendorDistributionsCsvQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetVendorDistributionsCsvQuery, GetVendorDistributionsCsvQueryVariables>(GetVendorDistributionsCsvDocument, options);
        }
export type GetVendorDistributionsCsvQueryHookResult = ReturnType<typeof useGetVendorDistributionsCsvQuery>;
export type GetVendorDistributionsCsvLazyQueryHookResult = ReturnType<typeof useGetVendorDistributionsCsvLazyQuery>;
export type GetVendorDistributionsCsvQueryResult = Apollo.QueryResult<GetVendorDistributionsCsvQuery, GetVendorDistributionsCsvQueryVariables>;
export const RequestVendorClaimDocument = gql`
    mutation RequestVendorClaim($vendorId: Int!) {
  requestVendorClaim(vendorId: $vendorId)
}
    `;
export type RequestVendorClaimMutationFn = Apollo.MutationFunction<RequestVendorClaimMutation, RequestVendorClaimMutationVariables>;

/**
 * __useRequestVendorClaimMutation__
 *
 * To run a mutation, you first call `useRequestVendorClaimMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useRequestVendorClaimMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [requestVendorClaimMutation, { data, loading, error }] = useRequestVendorClaimMutation({
 *   variables: {
 *      vendorId: // value for 'vendorId'
 *   },
 * });
 */
export function useRequestVendorClaimMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<RequestVendorClaimMutation, RequestVendorClaimMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<RequestVendorClaimMutation, RequestVendorClaimMutationVariables>(RequestVendorClaimDocument, options);
      }
export type RequestVendorClaimMutationHookResult = ReturnType<typeof useRequestVendorClaimMutation>;
export type RequestVendorClaimMutationResult = Apollo.MutationResult<RequestVendorClaimMutation>;
export type RequestVendorClaimMutationOptions = Apollo.BaseMutationOptions<RequestVendorClaimMutation, RequestVendorClaimMutationVariables>;
export const ClaimVendorDocument = gql`
    mutation ClaimVendor($vendorId: Int!, $claimKey: String!) {
  claimVendor(vendorId: $vendorId, claimKey: $claimKey)
}
    `;
export type ClaimVendorMutationFn = Apollo.MutationFunction<ClaimVendorMutation, ClaimVendorMutationVariables>;

/**
 * __useClaimVendorMutation__
 *
 * To run a mutation, you first call `useClaimVendorMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useClaimVendorMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [claimVendorMutation, { data, loading, error }] = useClaimVendorMutation({
 *   variables: {
 *      vendorId: // value for 'vendorId'
 *      claimKey: // value for 'claimKey'
 *   },
 * });
 */
export function useClaimVendorMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<ClaimVendorMutation, ClaimVendorMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<ClaimVendorMutation, ClaimVendorMutationVariables>(ClaimVendorDocument, options);
      }
export type ClaimVendorMutationHookResult = ReturnType<typeof useClaimVendorMutation>;
export type ClaimVendorMutationResult = Apollo.MutationResult<ClaimVendorMutation>;
export type ClaimVendorMutationOptions = Apollo.BaseMutationOptions<ClaimVendorMutation, ClaimVendorMutationVariables>;
export const ConsolidateVendorsDocument = gql`
    mutation ConsolidateVendors($vendorId: Int!) {
  consolidateVendors(vendorId: $vendorId)
}
    `;
export type ConsolidateVendorsMutationFn = Apollo.MutationFunction<ConsolidateVendorsMutation, ConsolidateVendorsMutationVariables>;

/**
 * __useConsolidateVendorsMutation__
 *
 * To run a mutation, you first call `useConsolidateVendorsMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useConsolidateVendorsMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [consolidateVendorsMutation, { data, loading, error }] = useConsolidateVendorsMutation({
 *   variables: {
 *      vendorId: // value for 'vendorId'
 *   },
 * });
 */
export function useConsolidateVendorsMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<ConsolidateVendorsMutation, ConsolidateVendorsMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<ConsolidateVendorsMutation, ConsolidateVendorsMutationVariables>(ConsolidateVendorsDocument, options);
      }
export type ConsolidateVendorsMutationHookResult = ReturnType<typeof useConsolidateVendorsMutation>;
export type ConsolidateVendorsMutationResult = Apollo.MutationResult<ConsolidateVendorsMutation>;
export type ConsolidateVendorsMutationOptions = Apollo.BaseMutationOptions<ConsolidateVendorsMutation, ConsolidateVendorsMutationVariables>;
export const GetVendorProfessionsDocument = gql`
    query GetVendorProfessions {
  getVendorProfessions {
    id
    name
  }
}
    `;

/**
 * __useGetVendorProfessionsQuery__
 *
 * To run a query within a React component, call `useGetVendorProfessionsQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetVendorProfessionsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetVendorProfessionsQuery({
 *   variables: {
 *   },
 * });
 */
export function useGetVendorProfessionsQuery(baseOptions?: ApolloReactHooks.QueryHookOptions<GetVendorProfessionsQuery, GetVendorProfessionsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<GetVendorProfessionsQuery, GetVendorProfessionsQueryVariables>(GetVendorProfessionsDocument, options);
      }
export function useGetVendorProfessionsLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<GetVendorProfessionsQuery, GetVendorProfessionsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<GetVendorProfessionsQuery, GetVendorProfessionsQueryVariables>(GetVendorProfessionsDocument, options);
        }
export type GetVendorProfessionsQueryHookResult = ReturnType<typeof useGetVendorProfessionsQuery>;
export type GetVendorProfessionsLazyQueryHookResult = ReturnType<typeof useGetVendorProfessionsLazyQuery>;
export type GetVendorProfessionsQueryResult = Apollo.QueryResult<GetVendorProfessionsQuery, GetVendorProfessionsQueryVariables>;
export const UpdateVendorDocument = gql`
    mutation UpdateVendor($vendorId: Int!, $name: String!, $email: String!, $showEmail: Boolean, $city: String!, $zipCode: String!, $address1: String, $address2: String, $phone: String, $showPhone: Boolean, $linkText: String, $linkUrl: String, $country: String, $longDesc: String, $companyNumber: String!, $profession: Int, $production2: Int, $production3: Int, $peopleName: String, $lat: Float, $lng: Float) {
  updateVendor(
    vendorId: $vendorId
    name: $name
    email: $email
    showEmail: $showEmail
    city: $city
    zipCode: $zipCode
    address1: $address1
    address2: $address2
    phone: $phone
    showPhone: $showPhone
    linkText: $linkText
    linkUrl: $linkUrl
    country: $country
    longDesc: $longDesc
    companyNumber: $companyNumber
    profession: $profession
    production2: $production2
    production3: $production3
    peopleName: $peopleName
    lat: $lat
    lng: $lng
  ) {
    id
    name
    email
    city
    address1
    address2
    zipCode
    showEmail
    phone
    showPhone
    companyNumber
    linkText
    linkUrl
    country
    longDesc
    profession
    production2
    production3
    peopleName
    lat
    lng
  }
}
    `;
export type UpdateVendorMutationFn = Apollo.MutationFunction<UpdateVendorMutation, UpdateVendorMutationVariables>;

/**
 * __useUpdateVendorMutation__
 *
 * To run a mutation, you first call `useUpdateVendorMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateVendorMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateVendorMutation, { data, loading, error }] = useUpdateVendorMutation({
 *   variables: {
 *      vendorId: // value for 'vendorId'
 *      name: // value for 'name'
 *      email: // value for 'email'
 *      showEmail: // value for 'showEmail'
 *      city: // value for 'city'
 *      zipCode: // value for 'zipCode'
 *      address1: // value for 'address1'
 *      address2: // value for 'address2'
 *      phone: // value for 'phone'
 *      showPhone: // value for 'showPhone'
 *      linkText: // value for 'linkText'
 *      linkUrl: // value for 'linkUrl'
 *      country: // value for 'country'
 *      longDesc: // value for 'longDesc'
 *      companyNumber: // value for 'companyNumber'
 *      profession: // value for 'profession'
 *      production2: // value for 'production2'
 *      production3: // value for 'production3'
 *      peopleName: // value for 'peopleName'
 *      lat: // value for 'lat'
 *      lng: // value for 'lng'
 *   },
 * });
 */
export function useUpdateVendorMutation(baseOptions?: ApolloReactHooks.MutationHookOptions<UpdateVendorMutation, UpdateVendorMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useMutation<UpdateVendorMutation, UpdateVendorMutationVariables>(UpdateVendorDocument, options);
      }
export type UpdateVendorMutationHookResult = ReturnType<typeof useUpdateVendorMutation>;
export type UpdateVendorMutationResult = Apollo.MutationResult<UpdateVendorMutation>;
export type UpdateVendorMutationOptions = Apollo.BaseMutationOptions<UpdateVendorMutation, UpdateVendorMutationVariables>;
export const SearchVendorsDocument = gql`
    query SearchVendors($groupId: Int!, $search: String, $profession: Int) {
  searchVendors(groupId: $groupId, search: $search, profession: $profession) {
    id
    name
    city
    zipCode
    image
    disabled
  }
}
    `;

/**
 * __useSearchVendorsQuery__
 *
 * To run a query within a React component, call `useSearchVendorsQuery` and pass it any options that fit your needs.
 * When your component renders, `useSearchVendorsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSearchVendorsQuery({
 *   variables: {
 *      groupId: // value for 'groupId'
 *      search: // value for 'search'
 *      profession: // value for 'profession'
 *   },
 * });
 */
export function useSearchVendorsQuery(baseOptions: ApolloReactHooks.QueryHookOptions<SearchVendorsQuery, SearchVendorsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return ApolloReactHooks.useQuery<SearchVendorsQuery, SearchVendorsQueryVariables>(SearchVendorsDocument, options);
      }
export function useSearchVendorsLazyQuery(baseOptions?: ApolloReactHooks.LazyQueryHookOptions<SearchVendorsQuery, SearchVendorsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return ApolloReactHooks.useLazyQuery<SearchVendorsQuery, SearchVendorsQueryVariables>(SearchVendorsDocument, options);
        }
export type SearchVendorsQueryHookResult = ReturnType<typeof useSearchVendorsQuery>;
export type SearchVendorsLazyQueryHookResult = ReturnType<typeof useSearchVendorsLazyQuery>;
export type SearchVendorsQueryResult = Apollo.QueryResult<SearchVendorsQuery, SearchVendorsQueryVariables>;