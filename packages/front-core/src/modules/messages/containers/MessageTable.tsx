import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import {
  Alert,
  Box,
  Chip,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableRow,
  useTheme,
} from '@mui/material';
import { formatUserName, UserLists, UserListsType } from 'camap-common';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GetMessageByIdQuery, useGetMessageByIdLazyQuery } from '../../../gql';
import { formatAbsoluteDate } from '../../../utils/fomat';
import { PlateMessageViewer } from '../editor/PlateMessageViewer';
import { getMessageEditorValueFromSlateContent } from '../editor/messageEditorSchema';
import { hydrateMessageImagesFromAttachments } from '../editor/hydrateMessageImagesFromAttachments';

type MessageAttachment = NonNullable<
  NonNullable<GetMessageByIdQuery['message']>['attachments']
>[number];
/** Attached file (as opposed to an image embedded in the message body) */
type MessageOtherAttachment = Extract<MessageAttachment, { fileName: string }>;

export interface MessageTableProps {
  messageId: number;
}

function getListName(listId: string): UserListsType | undefined {
  const lists = UserLists.getLists();

  const list = lists.find((l) => {
    return l.type === listId;
  });

  if (!list) return;

  return list && list.type;
}

const MessageTable = ({ messageId }: MessageTableProps) => {
  const { t } = useTranslation(['messages/default', 'members/lists']);
  const theme = useTheme();

  const [
    getMessageById,
    { data: messageData, loading: messageLoading, error: messageError },
  ] = useGetMessageByIdLazyQuery();

  React.useEffect(() => {
    getMessageById({
      variables: { id: messageId },
    });
  }, [getMessageById, messageId]);

  const message = messageData?.message;
  const listName =
    message?.recipientListId && getListName(message.recipientListId);

  const TableTitleCell = ({ title }: { title: string }) => (
    <TableCell
      align="right"
      sx={{
        whiteSpace: 'nowrap',
        width: {
          sm: '33%',
          md: '20%',
        },
      }}
    >
      {title}
    </TableCell>
  );

  const [parseError, setParseError] = useState<string | null>(null);
  const messageBody = React.useMemo(() => {
    if (!message?.slateContent) return;
    try {
      const parsed = getMessageEditorValueFromSlateContent(message.slateContent);
      return hydrateMessageImagesFromAttachments(
        parsed,
        message.attachments || undefined,
      );
    } catch (e) {
      console.error('Error getting message editor value from slate content:', e);
      setParseError((e as Error).message);
    }
  }, [message]);

  if (messageError) return <ApolloErrorAlert error={messageError} />;
  if (messageLoading) return <CircularProgress />;

  const isDynamicList = listName && UserLists.isDynamic(listName);

  const otherAttachments = (message?.attachments ?? []).filter(
    (attachment): attachment is MessageOtherAttachment => 'fileName' in attachment,
  );

  return (
    <>
      {parseError && (
        <Alert severity="error">
          {t('errorReusingMessage', { error: parseError })}
        </Alert>
      )}
      {message && (
        <Table sx={{ tableLayout: 'fixed' }}>
          <TableBody>
            <TableRow>
              <TableTitleCell title={`${t('subject')} :`} />
              <TableCell>{message.title}</TableCell>
            </TableRow>
            <TableRow>
              <TableTitleCell title={`${t('sentOnThe')} :`} />
              <TableCell>
                {formatAbsoluteDate(new Date(message.date), true)}
              </TableCell>
            </TableRow>

            <TableRow>
              <TableTitleCell title={`${t('sender')} :`} />
              <TableCell>
                {message.sender === null
                  ? 'inconnu'
                  : `${formatUserName(message.sender)}`}
              </TableCell>
            </TableRow>

            <TableRow>
              <TableTitleCell
                title={`${t('receiver', {
                  count: message.recipients.length,
                })} :`}
              />
              {listName && !isDynamicList ? (
                <TableCell>{t(`members/lists:${listName}`)}</TableCell>
              ) : (
                <TableCell>
                  <Box display="flex" flexWrap="wrap">
                    {message.recipients.map((a) => (
                      <Box m={0.5} key={a}>
                        <Chip
                          label={a}
                          size={
                            theme.breakpoints.down('md') ? 'small' : 'medium'
                          }
                        />
                      </Box>
                    ))}
                  </Box>
                </TableCell>
              )}
            </TableRow>

            {otherAttachments && otherAttachments.length > 0 && (
              <TableRow>
                <TableTitleCell
                  title={`${t('attachment', {
                    count: otherAttachments.length,
                  })} :`}
                />
                <TableCell>
                  <Box display="flex" flexWrap="wrap">
                    {otherAttachments.map((r) => (
                      <Box m={0.5} key={r.fileName} maxWidth="100%">
                        <Chip
                          size={
                            theme.breakpoints.down('md') ? 'small' : 'medium'
                          }
                          label={r.fileName}
                          sx={{ maxWidth: '100%' }}
                        />
                      </Box>
                    ))}
                  </Box>
                </TableCell>
              </TableRow>
            )}

            <TableRow>
              <TableCell colSpan={2}>
                {messageBody && <PlateMessageViewer value={messageBody} />}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      )}
    </>
  );
};

export default MessageTable;
