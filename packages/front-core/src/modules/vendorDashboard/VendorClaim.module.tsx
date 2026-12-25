import CircularProgressBox from "@components/utils/CircularProgressBox";
import ApolloErrorAlert from "@components/utils/errors/ApolloErrorAlert";
import { useClaimVendorMutation, useGetClaimableVendorsQuery, useGetDefaultVendorByUserIdQuery } from "@gql";
import { Alert, Box, Button, Card, CardContent, Typography } from "@mui/material";
import { useCamapTranslation } from "@utils/hooks/use-camap-translation";
import { goTo } from "@utils/url";
import VendorsMergeMessage from "./VendorsMergeMessage";

export interface VendorClaimProps {
    vendorId: number;
    /** Clé du lien reçu à l'email de la fiche producteur */
    claimKey: string;
}

/** Ouvert par le lien de confirmation : termine la revendication d'une fiche producteur. */
const VendorClaimModule = ({ vendorId, claimKey }: VendorClaimProps) => {
    const { tVendorDash } = useCamapTranslation({ tVendorDash: "vendorDashboard" });

    const { data, loading, error } = useGetClaimableVendorsQuery();
    // en erreur quand le compte n'a encore aucune fiche : la consolidation n'est alors pas annoncée
    const { data: defaultVendorData, loading: defaultVendorLoading } = useGetDefaultVendorByUserIdQuery({
        variables: { userId: window._Camap.userId || -1 }
    });
    const [claimVendor, { loading: claiming, error: claimError }] = useClaimVendorMutation();

    const onConfirm = async () => {
        try {
            await claimVendor({ variables: { vendorId, claimKey } });
            goTo('/vendor/dashboard');
        } catch (e) {
            // affichée avec claimError
            console.error('Error claiming vendor:', e);
        }
    };

    if (loading || defaultVendorLoading) return <CircularProgressBox />;
    if (error) return <ApolloErrorAlert error={error} />;

    const vendor = data?.getClaimableVendors.find(({ id }) => id === vendorId);
    if (!vendor) return <Alert severity="error">{tVendorDash("claimLinkInvalid")}</Alert>;

    const defaultVendor = defaultVendorData?.getDefaultVendorByUserId;

    return <Card>
        <CardContent>
            <Typography variant="h2" gutterBottom>{tVendorDash("confirmClaim")}</Typography>
            <Typography variant="h4" gutterBottom>{vendor.name}</Typography>
            <Alert severity="warning" sx={{ mb: 2 }}>
                <strong>{tVendorDash("warning")}</strong> {tVendorDash("actionCannotBeUndone")}
            </Alert>
            <Alert severity="warning" sx={{ mb: 2 }}>{tVendorDash("claimConfirmationMessage")}</Alert>
            <Alert severity="info" sx={{ mb: 2 }}>{tVendorDash("claimConfirmationInfoRights")}</Alert>
            {defaultVendor && <>
                <Typography variant="h5">{tVendorDash("claimConfirmationMerge")}</Typography>
                <VendorsMergeMessage mergeTarget={defaultVendor} mergedVendors={[vendor]} />
            </>}
            {claimError && <Box mb={2}><ApolloErrorAlert error={claimError} /></Box>}
            <Box display="flex" justifyContent="flex-end" gap={1}>
                <Button onClick={() => goTo('/home')}>{tVendorDash("noCancel")}</Button>
                <Button variant="contained" onClick={onConfirm} disabled={claiming}>
                    {claiming ? tVendorDash("claiming") : tVendorDash("yesClaim")}
                </Button>
            </Box>
        </CardContent>
    </Card>;
};

export default VendorClaimModule;
