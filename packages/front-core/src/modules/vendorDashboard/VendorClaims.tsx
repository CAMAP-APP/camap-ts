import ApolloErrorAlert from "@components/utils/errors/ApolloErrorAlert";
import { GetClaimableVendorsQuery, useGetClaimableVendorsQuery, useRequestVendorClaimMutation } from "@gql";
import { Alert, Box, Button, Collapse, IconButton, List, ListItem, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from "@mui/material";
import { useCamapTranslation } from "@utils/hooks/use-camap-translation";
import { PropsFrom } from "@utils/ts-react";
import { useState } from "react";
import { VendorImage } from "../../components/vendor/VendorImage";
import CamapIcon, { CamapIconId } from "@components/utils/CamapIcon";

const VendorClaimRow = ({ vendor, onClaim, disabled }: {
    vendor: GetClaimableVendorsQuery['getClaimableVendors'][number],
    onClaim: (vendorId:number) => void,
    disabled: boolean
}) => {
    const [open, setOpen] = useState(false);
    const { tVendorDash } = useCamapTranslation({ tVendorDash: "vendorDashboard" });

    const groups = [...new Set(vendor.activeCatalogs?.map(catalog => catalog.group.name))];

    const groupsList = groups.length > 0
        ?   <List dense sx={{ maxHeight: "68px", overflowY: 'auto' }}>
            {groups.map(g => <ListItem key={g}>{g}</ListItem>)}
            </List>
        : tVendorDash("none");
    const contractsList = vendor.allCatalogs.length > 0
        ?   <List dense sx={{ maxHeight: "68px", overflowY: 'auto' }}>
            {vendor.activeCatalogs?.map(
                catalog => <ListItem key={catalog.id}>
                    {tVendorDash('vendorCatalogListItem', {
                        catalogName: catalog.name,
                        subscriptionCount: catalog.subscriptionsCount || 0
                    })}
                </ListItem>
            )}
            {`(${vendor.allCatalogs.length - vendor.activeCatalogs.length} inactif)`}
            </List>
        : tVendorDash("none")

    return <>
        <TableRow sx={{ '& > td': { borderBottom: 'unset' } }}>
            <TableCell>
                <IconButton
                    aria-label="expand row"
                    size="small"
                    onClick={() => setOpen(!open)}
                >
                    <CamapIcon id={open ? CamapIconId.chevronUp : CamapIconId.chevronDown} />
                </IconButton>
            </TableCell>
            <TableCell style={{ height: "100%", padding: 0, width: "50px", overflow: "hidden" }}>
                <VendorImage vendor={vendor} width={"50px"} height={"50px"}/>
            </TableCell>
            <TableCell>{vendor.name}</TableCell>
            <TableCell sx={{ display: { xs: 'none', md: 'revert' } }}>
                {(vendor.companyNumber && vendor.companyNumber !== '') ? vendor.companyNumber : tVendorDash("unknownVAT")}
            </TableCell>
            <TableCell sx={{ display: { xs: 'none', md: 'revert' } }}>
                {groupsList}
            </TableCell>
            <TableCell sx={{ display: { xs: 'none', md: 'revert' } }}>
                {contractsList}
            </TableCell>
            <TableCell>
                <Box sx={{ display: "flex", flexFlow: "column" }}>
                    <Button variant='contained' color="warning" size="small"
                        onClick={() => onClaim(vendor.id)}
                        disabled={disabled}
                    >
                        {tVendorDash("claim")}
                    </Button>
                    <Button
                        variant="outlined"
                        size="small"
                        href={`mailto:${vendor.email}`}
                    >
                        <span className="glyphicon glyphicon-envelope" />&nbsp;{tVendorDash("contactGroups")}
                    </Button>
                </Box>
            </TableCell>
        </TableRow>
        <TableRow>
            <TableCell style={{ paddingBottom: 0, paddingTop: 0 }} colSpan={8}>
                <Collapse in={open} timeout="auto" unmountOnExit>
                <Box sx={{ margin: 1 }}>
                    <Typography variant="body1">{tVendorDash("vatNumber")}</Typography>
                    <Typography variant="body2">
                        {(vendor.companyNumber && vendor.companyNumber !== '') ? vendor.companyNumber : tVendorDash("unknownVAT")}
                    </Typography>
                    <Typography variant="body1">{tVendorDash("groups")}</Typography>
                    {groupsList}
                    <Typography variant="body1">{tVendorDash("contracts")}</Typography>
                    {contractsList}
                </Box>
                </Collapse>
            </TableCell>
        </TableRow>
    </>
}

export const VendorClaims = (
    props: {
        sx?: PropsFrom<typeof Box>['sx']
    }
) => {
    const { tVendorDash } = useCamapTranslation({ tVendorDash: "vendorDashboard" });

    // Claimable Vendors
    const {
        data: { getClaimableVendors: claimableVendors } = {},
        loading: claimableVendorsLoading,
        error: claimableVendorsError
    } = useGetClaimableVendorsQuery();

    const [requestVendorClaim, { loading: requestLoading, error: requestError }] = useRequestVendorClaimMutation();
    const [requestedVendorEmail, setRequestedVendorEmail] = useState<string | null>(null);

    // Le lien de confirmation part à l'email de la fiche : la revendication se termine dans VendorClaim.module
    const onClaimRequest = async (vendorId: number) => {
        setRequestedVendorEmail(null);
        try {
            await requestVendorClaim({ variables: { vendorId } });
            setRequestedVendorEmail(claimableVendors?.find(v => v.id === vendorId)?.email ?? '');
        } catch (error) {
            // affichée avec requestError
            console.error('Error requesting vendor claim:', error);
        }
    };

    if (
        claimableVendorsLoading ||
        claimableVendorsError ||
        claimableVendors && claimableVendors.length === 0
    ) {
        return <></>;
    }

    return <Box sx={{ ...props.sx }}>
        <Typography variant="h5" gutterBottom>{tVendorDash("yourEmailAssociatedVendors")}</Typography>
        {requestError && <Box mb={2}><ApolloErrorAlert error={requestError} /></Box>}
        {requestedVendorEmail !== null && <Alert severity="success" sx={{ mb: 2 }}>
            {tVendorDash("claimLinkSent", { email: requestedVendorEmail })}
        </Alert>}
        <TableContainer component={Paper} sx={{
                '& ul, & li': { m: 0, p:0 },
                '& td:not(:last-child)': { pr: 1 }
            }}>
            <Table size="small" padding="none">
                <TableHead>
                    <TableRow>
                        <TableCell sx={{ width: "15px" }} />
                        <TableCell />
                        <TableCell>{tVendorDash("name")}</TableCell>
                        <TableCell sx={{ display: { xs: 'none', md: 'revert' }, width: "115px" }} >{tVendorDash("vatNumber")}</TableCell>
                        <TableCell sx={{ display: { xs: 'none', md: 'revert' } }}>{tVendorDash("groups")}</TableCell>
                        <TableCell sx={{ display: { xs: 'none', md: 'revert' } }}>{tVendorDash("contracts")}</TableCell>
                        <TableCell sx={{ width: "200px" }} />
                    </TableRow>
                </TableHead>
                <TableBody>
                    {claimableVendors?.map((vendor) => 
                        <VendorClaimRow key={vendor.id} vendor={vendor} onClaim={onClaimRequest} disabled={requestLoading} />
                    )}
                </TableBody>
            </Table>
        </TableContainer>
    </Box>;
}