import { VendorDisabledReason } from "@gql";
import { Alert, AlertTitle } from "@mui/material";
import { useCamapTranslation } from "@utils/hooks/use-camap-translation";

/** Un producteur désactivé passe en lecture seule (même règle que l'API). */
export const isVendorLocked = (disabled?: VendorDisabledReason | null): boolean => disabled != null;

/** Raison « informations légales incomplètes » : la fiche reste modifiable pour compléter le SIRET. */
export const canEditVendorProfile = (disabled?: VendorDisabledReason | null): boolean =>
    disabled == null || disabled === VendorDisabledReason.IncompleteLegalInfos;

interface Props {
    disabled?: VendorDisabledReason | null;
}

const VendorDisabledAlert = ({ disabled }: Props) => {
    const { tVendorDash } = useCamapTranslation({ tVendorDash: "vendorDashboard" });

    if (!isVendorLocked(disabled)) return null;

    const reason = tVendorDash(`disabledReason_${disabled}`);
    const explanation = disabled === VendorDisabledReason.IncompleteLegalInfos
        ? tVendorDash("disabledVendorCompleteSiret")
        : tVendorDash("disabledVendorReadOnly");

    return <Alert severity="error" sx={{ mb: 2 }}>
        <AlertTitle>{tVendorDash("disabledVendorTitle")}</AlertTitle>
        {tVendorDash("disabledReasonLabel", { reason })}
        <br />
        {explanation}
    </Alert>;
};

export default VendorDisabledAlert;
