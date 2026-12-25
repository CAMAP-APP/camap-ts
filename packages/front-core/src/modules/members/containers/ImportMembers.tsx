import { LoadingButton } from '@mui/lab';
import {
  Alert,
  Box,
  Button,
  Card,
  Checkbox,
  Divider,
  FormControlLabel,
  Grid,
  Switch,
  Typography,
} from '@mui/material';
import React from 'react';
import { useNavigate } from 'react-router-dom';
import AlertError from '../../../components/utils/AlertError';
import CamapLink from '../../../components/utils/CamapLink';
import CircularProgressBox from '../../../components/utils/CircularProgressBox';
import ConfirmDialog from '../../../components/utils/ConfirmDialog';
import DropzoneArea from '../../../components/utils/DropzoneArea/DropzoneArea';
import ApolloErrorAlert from '../../../components/utils/errors/ApolloErrorAlert';
import {
  ImportAndCreateMembersMutation,
  SendInvitesToNewMembersMutation,
  useGetUsersFromEmailsLazyQuery,
  useImportAndCreateMembersMutation,
  useSendInvitesToNewMembersMutation,
} from '../../../gql';
import { decodeCsvFile } from '../../../utils/csv';
import { useCamapTranslation } from '../../../utils/hooks/use-camap-translation';
import ImportMembersTables, { FoundAccountCell } from '../components/ImportMembersTables';
import {
  findExistingAccount,
  isExistingAccount,
  MEMBER_CSV_COLUMNS,
  MemberCsvColumn,
  MemberCsvError,
  MemberCsvParseResult,
  parseMembersCsv,
} from '../importMembers.utils';
import { MembersContext } from '../MembersContext';

const LINE_ERROR_KEYS: Record<MemberCsvError['code'], string> = {
  missingNames: 'errors.missingNames',
  missingEmail: 'errors.missingEmail',
  email: 'errors.lineEmail',
  phone: 'errors.linePhone',
  phone2: 'errors.linePhone2',
  address1: 'errors.lineAddress1',
  zipCode: 'errors.lineZipCode',
  city: 'errors.lineCity',
  invalidValue: 'errors.lineInvalidValue',
};

const ImportMembers = () => {
  const { t, tCommon } = useCamapTranslation({
    t: 'members/import',
    tCommon: 'translation',
  });
  const navigate = useNavigate();
  const { groupId } = React.useContext(MembersContext);

  const [
    getUsersFromEmails,
    { data, error: getUsersError, loading: getUsersLoading },
  ] = useGetUsersFromEmailsLazyQuery();

  const [
    sendInvitesToNewMembersMutation,
    {
      data: sendInvitesData,
      loading: sendInvitesLoading,
      error: sendInvitesError,
    },
  ] = useSendInvitesToNewMembersMutation();
  const [
    importAndCreateMembersMutation,
    {
      data: importAndCreateData,
      loading: importAndCreateLoading,
      error: importAndCreateError,
    },
  ] = useImportAndCreateMembersMutation();

  const [users, setUsers] = React.useState<string[][]>([]);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [lineErrors, setLineErrors] = React.useState<MemberCsvError[]>([]);
  const [loading, setLoading] = React.useState<boolean>(false);
  const [loadedFileName, setLoadedFileName] = React.useState<string>();
  const [accountCreationModeChecked, setAccountCreationModeChecked] =
    React.useState<boolean>(false);
  const [accountCreationConsent, setAccountCreationConsent] =
    React.useState<boolean>(false);

  const [finalisedDialogOpen, openFinalisedDialog] = React.useState(false);
  const [alreadyMembersEmails, setAlreadyMembersEmails] = React.useState<
    string[]
  >([]);
  const [invitedEmails, setInvitedEmails] = React.useState<string[]>([]);

  const columnLabels = React.useMemo(
    () =>
      MEMBER_CSV_COLUMNS.reduce(
        (labels, column) => ({ ...labels, [column]: tCommon(column) }),
        {} as Record<MemberCsvColumn, string>,
      ),
    [tCommon],
  );
  const headers = React.useMemo(
    () => MEMBER_CSV_COLUMNS.map((column) => columnLabels[column]),
    [columnLabels],
  );

  const { registeredUser, unregisteredUser } = React.useMemo(() => {
    if (!data?.getUsersFromEmails || !users.length) {
      return { registeredUser: undefined, unregisteredUser: undefined };
    }

    const registered = users.filter((u) => isExistingAccount(u, data.getUsersFromEmails));

    const unregistered = users.filter((u) => !registered.includes(u));

    setLoading(false);
    return { registeredUser: registered, unregisteredUser: unregistered };
  }, [data, users]);

  // the account found may be someone else (e.g. the email of the file is the second email of an account)
  const foundAccounts = React.useMemo((): FoundAccountCell[] | undefined => {
    if (!registeredUser || !data?.getUsersFromEmails) return undefined;
    return registeredUser.map((member) => {
      const match = findExistingAccount(member, data.getUsersFromEmails);
      if (!match) return { label: '', warning: false };
      return {
        label: t('foundAccountLabel', {
          firstName: match.account.firstName,
          lastName: match.account.lastName,
          email: match.matchedEmail,
        }),
        warning: !match.sameName,
        warningLabel: t('foundAccountOtherName'),
      };
    });
  }, [registeredUser, data, t]);
  const hasFoundAccountWithOtherName = !!foundAccounts?.some((account) => account.warning);

  // rows of existing accounts are not sent to the API (only their email) : their errors do not block the import
  const errors = React.useMemo(() => {
    if (fileError) return [fileError];
    if (!registeredUser && !getUsersError) return [];
    const registeredRows = new Set(registeredUser ?? []);
    return lineErrors
      .filter((error) => !registeredRows.has(users[error.memberIndex]))
      .map((error) =>
        t('errors.line', {
          line: error.line,
          message: t(LINE_ERROR_KEYS[error.code], {
            firstName: error.firstName,
            lastName: error.lastName,
            email: error.email,
          }),
        }),
      );
  }, [fileError, lineErrors, registeredUser, getUsersError, users, t]);

  React.useEffect(() => {
    if (!getUsersError && !getUsersLoading) return;

    setLoading(false);
  }, [getUsersLoading, getUsersError]);

  const onFileLoad = async (files: File[]) => {
    if (files.length !== 1) return;

    setLoading(true);
    const file = files[0];
    setLoadedFileName(file.name);
    processCSV(await decodeCsvFile(file));
  };

  const getDropRejectMessage = (rejectedFile: File) => {
    return t('dropzone.dropReject', {
      fileName: rejectedFile.name,
    });
  };

  const formatFileError = (parseResult: MemberCsvParseResult): string => {
    switch (parseResult.fileError) {
      case 'unreadableFile':
        return t('errors.unreadableFile');
      case 'missingColumns':
        return t('errors.missingColumns', {
          columns: parseResult.missingColumns.map((column) => columnLabels[column]).join(', '),
        });
      default:
        return t('errors.emptyCSV');
    }
  };

  const processCSV = (dataString: string) => {
    const parseResult = parseMembersCsv(dataString, columnLabels);

    if (parseResult.fileError) {
      setFileError(formatFileError(parseResult));
      setLineErrors([]);
      setUsers([]);
      setLoading(false);
      return;
    }

    setFileError(null);
    setLineErrors(parseResult.errors);
    const emails = parseResult.members.reduce<string[]>((acc, member) => {
      const email1 = member[2];
      const email2 = member[6];
      if (email1) acc.push(email1);
      if (email2) acc.push(email2);
      return acc;
    }, []);
    getUsersFromEmails({ variables: { groupId, emails } });
    setUsers(parseResult.members);
  };

  const onTryAgain = () => {
    setFileError(null);
    setLineErrors([]);
    setUsers([]);
    setAccountCreationModeChecked(false);
    setAccountCreationConsent(false);
  };

  const onFinalise = async () => {
    if (!data || !unregisteredUser) return;
    const options = {
      variables: {
        groupId,
        withAccounts: data.getUsersFromEmails.map((u) => u.email),
        withoutAccounts: unregisteredUser.map((u) => {
          return {
            firstName: u[0],
            lastName: u[1],
            email: u[2],
            phone: u[3],
            firstName2: u[4],
            lastName2: u[5],
            email2: u[6],
            phone2: u[7],
            address1: u[8],
            address2: u[9],
            zipCode: u[10],
            city: u[11],
          };
        }),
      },
    };
    const mutation = accountCreationModeChecked
      ? importAndCreateMembersMutation
      : sendInvitesToNewMembersMutation;
    const result = await mutation(options);

    const newAlreadyMembersEmails: string[] = [];
    const newInvitedEmails: string[] = [];
    data.getUsersFromEmails.forEach((u) => {
      const data = accountCreationModeChecked
        ? (result.data as ImportAndCreateMembersMutation)
            ?.importAndCreateMembers
        : (result.data as SendInvitesToNewMembersMutation)
            ?.sendInvitesToNewMembers;
      if (!data) return;
      if (data.invitedAccounts.includes(u.id)) {
        newInvitedEmails.push(u.email);
        return;
      }
      if (!data.withAccounts.includes(u.id)) {
        // This user is already a member of this group
        let emails = `${u.email} `;
        if (u.email2) {
          emails += `${tCommon('and')}/${tCommon('or')} ${u.email2}`;
        }
        newAlreadyMembersEmails.push(emails);
      }
    });
    setAlreadyMembersEmails(newAlreadyMembersEmails);
    setInvitedEmails(newInvitedEmails);

    openFinalisedDialog(true);
  };

  const onFinalisedDialogConfirm = () => {
    openFinalisedDialog(false);
    navigate(-1);
  };

  const onAccountCreationModeChange = () => {
    setAccountCreationModeChecked(!accountCreationModeChecked);
    setAccountCreationConsent(false);
    if (!accountCreationModeChecked) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const onAccountCreationConsentChange = () => {
    setAccountCreationConsent(!accountCreationConsent);
  };

  let mutationError = importAndCreateError || sendInvitesError;
  const mutationData = accountCreationModeChecked
    ? importAndCreateData?.importAndCreateMembers
    : sendInvitesData?.sendInvitesToNewMembers;

  return (
    <Box mb={2}>
      <Card>
        <Box p={2}>
          <Box display="flex" justifyContent="space-between">
            <Typography variant="h2" gutterBottom>
              {t('importMembers')}
            </Typography>
          </Box>

          <Box mb={1}>
            {getUsersError && <ApolloErrorAlert error={getUsersError} />}
            {mutationError && <ApolloErrorAlert error={mutationError} />}
          </Box>

          <Box>
            {errors &&
              errors.map((e) => (
                <Box key={e} mb={1}>
                  <AlertError message={e} />
                </Box>
              ))}
          </Box>

          {accountCreationModeChecked && (
            <Box mb={1}>
              <Alert severity="warning">{t('needConsentWarning')}</Alert>
            </Box>
          )}

          {registeredUser && unregisteredUser ? (
            <>
              {unregisteredUser.length > 0 && (
                <Box mb={4}>
                  <Typography gutterBottom variant="h4">
                    {t('peopleToImport')}
                  </Typography>
                  <Box mb={1} width="fit-content">
                    <Alert severity="info">
                      {t(
                        accountCreationModeChecked
                          ? 'accountWillBeCreatedForPeopleToImport'
                          : 'emailWillBeSentToPeopleToImport',
                      )}
                    </Alert>
                  </Box>
                  <ImportMembersTables
                    users={unregisteredUser}
                    headers={headers}
                  />
                </Box>
              )}
              {registeredUser.length > 0 && (
                <Box mb={2}>
                  <Typography gutterBottom variant="h4">
                    {t('existingAccounts')}
                  </Typography>
                  <Box mb={1} width="fit-content">
                    <Alert severity="info">
                      {t(
                        accountCreationModeChecked
                          ? 'existingAccountsWillJoinYourGroup'
                          : 'emailWillBeSentToExistingAccounts',
                      )}
                    </Alert>
                  </Box>
                  {hasFoundAccountWithOtherName && (
                    <Box mb={1} width="fit-content">
                      <Alert severity="warning">
                        {t('foundAccountOtherNameWarning')}
                      </Alert>
                    </Box>
                  )}
                  <ImportMembersTables
                    users={registeredUser}
                    headers={headers}
                    foundAccountHeader={t('foundAccount')}
                    foundAccounts={foundAccounts}
                  />
                </Box>
              )}
              <Box p={2} mb={2}>
                <Typography>
                  <b>{t('warning')}</b>
                </Typography>
                <Typography>{t('beforeValidating')}</Typography>
                <Typography>{t('ifDataAreNotCorrect')}</Typography>
                <Button variant="outlined" onClick={onTryAgain}>
                  {t('tryAgain')}
                </Button>
              </Box>

              <Box>
                {accountCreationModeChecked && (
                  <Box width="100%" pb={1}>
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={accountCreationConsent}
                          onChange={onAccountCreationConsentChange}
                        />
                      }
                      label={`${t('consent', {
                        count:
                          Math.min(
                            data?.getUsersFromEmails?.length || 0,
                            registeredUser.length,
                          ) + unregisteredUser.length,
                      })}`}
                    />
                  </Box>
                )}
                <LoadingButton
                  variant="contained"
                  onClick={onFinalise}
                  loading={sendInvitesLoading || importAndCreateLoading}
                  disabled={
                    errors.length > 0 ||
                    (accountCreationModeChecked && !accountCreationConsent)
                  }
                >
                  {t(
                    accountCreationModeChecked
                      ? 'finaliseImport'
                      : 'sendInvites',
                  )}
                </LoadingButton>
              </Box>
              {registeredUser && (
                <Box mt={2}>
                  <Divider />
                  <Box m={2} display="flex" alignItems="center">
                    <FormControlLabel
                      control={
                        <Switch
                          checked={accountCreationModeChecked}
                          onChange={onAccountCreationModeChange}
                        />
                      }
                      label={`${t('accountCreationMode')}`}
                    />
                    <Typography variant="caption">
                      {t('newModeWarningText')}
                    </Typography>
                  </Box>
                </Box>
              )}
              <ConfirmDialog
                open={finalisedDialogOpen}
                onConfirm={onFinalisedDialogConfirm}
                confirmButtonLabel={tCommon('back')}
                title={
                  alreadyMembersEmails.length &&
                  mutationData &&
                  !mutationData.withAccounts.length &&
                  !mutationData.withoutAccounts.length &&
                  !invitedEmails.length
                    ? undefined
                    : t(
                        accountCreationModeChecked
                          ? invitedEmails.length > 0 &&
                            !mutationData?.withAccounts.length &&
                            !mutationData?.withoutAccounts.length
                            ? 'invitesHaveBeenSent'
                            : !!mutationData?.withAccounts.length &&
                              !!mutationData?.withoutAccounts.length
                            ? 'accountHaveBeenCreatedAndInvitesHaveBeenSent'
                            : 'accountHaveBeenCreated'
                          : 'invitesHaveBeenSent',
                      )
                }
                content={
                  alreadyMembersEmails.length || invitedEmails.length ? (
                    <>
                      {invitedEmails.length > 0 && (
                        <Box mb={1}>
                          <Alert severity="info">
                            {t('accountsWithoutGroupInvited', {
                              emails: invitedEmails.join(', '),
                            })}
                          </Alert>
                        </Box>
                      )}
                      {alreadyMembersEmails.map((emails) => (
                        <Box key={emails} mb={1}>
                          <Alert severity="info">
                            {t('userIsAlreadyMember', { emails })}
                          </Alert>
                        </Box>
                      ))}
                    </>
                  ) : undefined
                }
              />
            </>
          ) : (
            <Grid container spacing={2}>
              <Grid item sm>
                <>
                  {loading ? (
                    <Box
                      minHeight={250}
                      height="100%"
                      flexGrow={1}
                      display="flex"
                      alignItems="center"
                      justifyContent="center"
                    >
                      <CircularProgressBox />
                      <Typography>
                        {t('fileNameLoading', { fileName: loadedFileName })}
                      </Typography>
                    </Box>
                  ) : (
                    <DropzoneArea
                      filesLimit={1}
                      acceptedFiles={[
                        '.csv, text/csv, application/vnd.ms-excel, application/csv, text/x-csv, application/x-csv, text/comma-separated-values, text/x-comma-separated-values',
                      ]}
                      dropzoneText={t('dropzone.text')}
                      getDropRejectMessage={getDropRejectMessage}
                      onChange={onFileLoad}
                    />
                  )}
                </>
              </Grid>
              <Grid item sm>
                <Typography>
                  {t('help.1')}
                </Typography>
                  <ol>
                    <li>
                      {t('help.2-1')}
                      <CamapLink href="/adherents.xls">{t('help.2-2')}</CamapLink>
                      .
                    </li>
                    <li>{t('help.3-1')}</li>
                    <li>{t('help.3-2')}</li>
                    <li>{t('help.4')}</li>
                    <li>{t('help.5')}</li>
                    <li>{t('help.6')}</li>
                    <li>{t('help.7')}</li>
                  </ol>
              </Grid>
            </Grid>
          )}
        </Box>
      </Card>
    </Box>
  );
};

export default ImportMembers;
