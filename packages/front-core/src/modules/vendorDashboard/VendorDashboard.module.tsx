import DatePicker from "@components/forms/Pickers/DatePicker";
import CamapIcon, { CamapIconId } from "@components/utils/CamapIcon";
import CircularProgressBox from "@components/utils/CircularProgressBox";
import { GetVendorsByUserIdQuery, useGetVendorDistributionsCsvLazyQuery, useGetVendorsByUserIdQuery, useUserAccountQuery } from "@gql";
import { Alert, Box, Button, Divider, Paper, Typography } from "@mui/material";
import { useCamapTranslation } from "@utils/hooks/use-camap-translation";
import { startOfYear } from "date-fns";
import DashboardLayout from "layout/DashboardLayout";
import { useState } from "react";
import { reactRouterDefaultProps } from "react-router-config";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { VendorImage } from "../../components/vendor/VendorImage";
import { VendorClaims } from "./VendorClaims";
import VendorConsolidation from "./VendorConsolidation";
import VendorContracts from "./VendorContracts";
import VendorEditDocuments from "./VendorEditDocuments";
import VendorForm from "./VendorForm";
import VendorEditImages from "./VendorEditImages";
import VendorDashDistributions from "./VendorDashDistributions";
import { exportVendorDistributionsCsv } from "./vendorDistribsCsv.utils";
import VendorDisabledAlert, { canEditVendorProfile, isVendorLocked } from "./VendorDisabledAlert";

const MultipleVendorDashContent = ({
    claimedVendors,
    refetchClaimedVendors
}: {
    claimedVendors: GetVendorsByUserIdQuery["getVendorsByUserId"]
    refetchClaimedVendors: () => void
}) => {

    const { tVendorDash } = useCamapTranslation({ tVendorDash: "vendorDashboard" });
    const [selectedVendor, setSelectedVendor] = useState<any>(null);

    const handleVendorSelection = (vendorId: number) => {
        const vendor = claimedVendors?.find(v => v.id === vendorId);
        setSelectedVendor(vendor);
    };

    const handleCancelConsolidation = () => {
        setSelectedVendor(null);
    };

    const handleConsolidationComplete = () => {
        // Refetch the vendors list to show the updated state
        refetchClaimedVendors();
        setSelectedVendor(null);
    };

    return <>
        <h4>{tVendorDash("multipleVendorProfiles")}</h4>
        <p>{tVendorDash("chooseUniqueProfile")}</p>
        <div className="row" style={{ justifyContent: "center", display: "flex" }}>
            {claimedVendors?.map(vendor => <div className="col-md-4"
                key={`vendor-${vendor.id}`}>
                <div className="panel panel-default" style={{ marginBottom: "15px" }}>
                    <div className="panel-body text-center">
                        <div style={{ marginBottom: "10px" }}>
                            <VendorImage vendor={vendor} />
                        </div>

                        <h4 style={{ margin: "10px 0 5px 0", fontSize: "16px", fontWeight: "bold" }}>
                            {vendor.name}
                        </h4>

                        <div style={{ marginBottom: "8px" }}>
                            <small className="text-muted">
                                <i className="icon icon-file-text" style={{ marginRight: "5px" }} />
                                {vendor.companyNumber ?? tVendorDash("unknownVatNumber")}
                            </small>
                        </div>

                        <div style={{ marginBottom: "15px" }}>
                            <small>
                                <i className="icon icon-users" style={{ marginRight: "5px" }} />
                                {[...new Set(vendor.activeCatalogs?.map(catalog => catalog.group.name))]
                                    .filter(Boolean)
                                    .join(", ") || tVendorDash("none")}
                            </small>
                        </div>

                        <button
                            className="btn btn-primary btn-sm"
                            onClick={() => handleVendorSelection(vendor.id)}
                            style={{ width: "100%" }}
                        >
                            <i className="icon icon-check" style={{ marginRight: "5px" }} />
                            {tVendorDash("chooseThisProfile")}
                        </button>
                    </div>
                </div>
            </div>)}
        </div>

        <VendorConsolidation
            open={selectedVendor != null}
            onClose={handleCancelConsolidation}
            selectedVendor={selectedVendor}
            vendorsToConsolidate={claimedVendors}
            onConsolidationComplete={handleConsolidationComplete}
        />
    </>
}

const VendorDashContent = ({
    vendor,
    refetchClaimedVendors
}: {
    vendor: GetVendorsByUserIdQuery["getVendorsByUserId"][number]
    refetchClaimedVendors: () => void
}) => {
    const { tVendorDash } = useCamapTranslation({ tVendorDash: "vendorDashboard" });
    const [fromDate, setFromDate] = useState<Date>(() => startOfYear(new Date()));
    const [getDistributionsForCsv, { loading: csvLoading }] = useGetVendorDistributionsCsvLazyQuery();

    const handleExportCsv = async () => {
        const { data } = await getDistributionsForCsv({
            variables: { vendorId: vendor.id, fromDate },
        });
        if (data?.vendor) {
            exportVendorDistributionsCsv(
                data.vendor.allCatalogs,
                data.vendor.allDistributions,
                vendor.name,
            );
        }
    };

    return <>
        <Box sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
        }}>
            <Typography variant="h2">{tVendorDash("welcome")}</Typography>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                <Button variant="outlined" onClick={handleExportCsv} disabled={csvLoading}>
                    {tVendorDash("exportDistributionsCsv")}
                </Button>
                <DatePicker
                    label={tVendorDash("exportFromDate")}
                    value={fromDate}
                    onChange={(date: Date | null) => { if (date) setFromDate(date); }}
                    inputFormat="dd/MM/yyyy"
                    textFieldProps={{ size: 'small', sx: { width: 160 } }}
                />
                <Button variant="contained" href={`/vendor/view/${vendor.id}`}>{tVendorDash("visitPublicProfile")}</Button>
            </Box>
        </Box>
        <Divider sx={{ mt: 2, mb: 2 }} />
        <VendorDisabledAlert disabled={vendor.disabled} />
        <VendorDashDistributions vendorId={vendor.id} />
    </>
}

const VendorDashboardRouter = (props: { basePath: string }) => {

    const { tVendorDash } = useCamapTranslation({ tVendorDash: "vendorDashboard" });
    const {
        data: userData,
        loading: userLoading,
        error: userError,
    } = useUserAccountQuery();

    // Check if user has claimed vendors (using minimal query)
    const {
        data: { getVendorsByUserId: claimedVendors } = {},
        loading: claimedVendorsLoading,
        error: claimedVendorsError,
        refetch: refetchClaimedVendors,
    } = useGetVendorsByUserIdQuery({
        variables: { userId: userData?.me?.id || -1 },
        skip: !userData?.me?.id,
    });

    if (userLoading || claimedVendorsLoading) {
        return <CircularProgressBox />;
    }

    if (userError || claimedVendorsError) {
        return <Alert severity="error">
            {(userError || claimedVendorsError)?.message}
        </Alert>;
    }

    if (claimedVendors?.length !== 1)
        return <Paper>
            <div className="row">
                <div className="col-md-12">
                    {!claimedVendors || claimedVendors?.length < 1 && <h4>{tVendorDash("noVendorProfiles")}</h4>}
                    {claimedVendors && claimedVendors?.length > 1 && <MultipleVendorDashContent
                        claimedVendors={claimedVendors}
                        refetchClaimedVendors={refetchClaimedVendors} />}
                </div>
            </div>
            <div className="row">
                <VendorClaims onClaim={() => { refetchClaimedVendors() }} />
            </div>
        </Paper>

    const vendor = claimedVendors[0];
    const readOnly = isVendorLocked(vendor.disabled);
    const withDisabledAlert = (element: JSX.Element) => <>
        <VendorDisabledAlert disabled={vendor.disabled} />
        {element}
    </>;

    const nav = [
        {
            label: tVendorDash('vendorDashboardProfile'),
            icon: <CamapIcon id={CamapIconId.user} />,
            path: '/edit',
            element: withDisabledAlert(<VendorForm vendorId={vendor.id} onSuccess={refetchClaimedVendors} readOnly={!canEditVendorProfile(vendor.disabled)} />)
        },
        {
            label: tVendorDash('contracts'),
            icon: <CamapIcon id={CamapIconId.contract} />,
            path: '/contracts',
            element: withDisabledAlert(<VendorContracts vendorId={vendor.id} />)
        },
        {
            label: tVendorDash('vendorDashboardDistributions'),
            icon: <CamapIcon id={CamapIconId.distribution} />,
            path: '/distributions',
            element: withDisabledAlert(<VendorDashDistributions vendorId={vendor.id} />)
        },
        {
            label: tVendorDash('vendorDashboardDocuments'),
            icon: <CamapIcon id={CamapIconId.file} />,
            path: '/documents',
            element: withDisabledAlert(<VendorEditDocuments vendorId={vendor.id} readOnly={readOnly} />)
        },
        {
            label: tVendorDash('vendorDashboardImages'),
            icon: <CamapIcon id={CamapIconId.image} />,
            path: '/images',
            element: withDisabledAlert(<VendorEditImages vendorId={vendor.id} readOnly={readOnly} />)
        }
    ]

    return <BrowserRouter {...reactRouterDefaultProps} basename={props.basePath} >
        <Routes>
            <Route element={
                <DashboardLayout
                    navigation={nav}
                    home={{
                        label: tVendorDash('vendorDashboardHome', { vendorName: vendor.name }),
                        icon: <CamapIcon id={CamapIconId.vendor} />,
                        path: '/'
                    }}
                />
            }>
                <Route path="/" element={<VendorDashContent vendor={vendor} refetchClaimedVendors={refetchClaimedVendors} />} />
                {nav.map(({ element, path }) => <Route key={path} element={element} path={path} />)}
            </Route>
        </Routes>
    </BrowserRouter>
}

export default VendorDashboardRouter;