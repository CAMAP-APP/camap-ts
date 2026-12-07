import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material';
import React from 'react';

export interface FoundAccountCell {
  label: string;
  /** The account does not have the name of the member : highlight it */
  warning: boolean;
  warningLabel?: string;
}

interface ImportMembersTablesProps {
  users: string[][];
  headers: string[];
  /** Optional extra column : the CAMAP account found for each row */
  foundAccountHeader?: string;
  foundAccounts?: FoundAccountCell[];
}

const ImportMembersTables = ({
  users,
  headers,
  foundAccountHeader,
  foundAccounts,
}: ImportMembersTablesProps) => {
  return (
    <Table padding="checkbox" size="small">
      <TableHead>
        <TableRow>
          {headers.map((h) => (
            <TableCell key={h}>{h}</TableCell>
          ))}
          {foundAccounts && <TableCell>{foundAccountHeader}</TableCell>}
        </TableRow>
      </TableHead>
      <TableBody>
        {users.map((user, index) => {
          return (
            <TableRow hover tabIndex={-1} key={`${index}_${user[2]}`}>
              {user.map((userProp, index) => (
                <TableCell
                  key={`${headers[index]}_${userProp}`}
                  sx={{ wordBreak: 'break-word' }}
                >
                  {userProp}
                </TableCell>
              ))}
              {foundAccounts && (
                <TableCell
                  sx={{
                    wordBreak: 'break-word',
                    color: foundAccounts[index]?.warning ? 'warning.dark' : undefined,
                    fontWeight: foundAccounts[index]?.warning ? 'bold' : undefined,
                  }}
                >
                  {foundAccounts[index]?.label}
                  {foundAccounts[index]?.warning && (
                    <Box component="span" display="block">
                      {foundAccounts[index]?.warningLabel}
                    </Box>
                  )}
                </TableCell>
              )}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
};
export default ImportMembersTables;
