import { CreateGroupInput } from '@gql';
import * as yup from 'yup';
import { PlaceFormValues, placeSchema, toFormValues, toPlaceInput } from '../groupPlaces/groupPlaces.utils';

export interface GroupCreateValues extends PlaceFormValues {
  groupName: string;
}

/** Longueur de la colonne de la table Group */
export const GROUP_NAME_MAX_LENGTH = 64;

/** Les messages sont des clés de group-create.json et, pour le lieu, de group-places.json */
export const groupCreateSchema = placeSchema.shape({
  groupName: yup.string().trim().required('groupNameRequired'),
});

export const INITIAL_VALUES: GroupCreateValues = { groupName: '', ...toFormValues() };

export const toCreateGroupInput = (values: GroupCreateValues): CreateGroupInput => ({
  name: values.groupName,
  place: toPlaceInput(values),
});

/** camap-hx y choisit le nouveau groupe pour la session, puis affiche son accueil. */
export const getCreatedGroupUrl = (groupId: number): string => `/group/created/${groupId}`;

export const openPage = (url: string): void => window.location.assign(url);
