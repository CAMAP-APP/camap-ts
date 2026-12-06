import { LoadingButton } from '@mui/lab';
import {
  Alert,
  Box,
  Button,
  Card,
  Link,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { saveAs } from 'file-saver';
import React from 'react';
import AlertError from '../../components/utils/AlertError';
import CircularProgressBox from '../../components/utils/CircularProgressBox';
import DropzoneArea from '../../components/utils/DropzoneArea/DropzoneArea';
import ApolloErrorAlert from '../../components/utils/errors/ApolloErrorAlert';
import {
  ProductImportWarningCode,
  useCatalogProductsCsvQuery,
  useImportCatalogProductsMutation,
} from '../../gql';
import { useCamapTranslation } from '../../utils/hooks/use-camap-translation';
import {
  buildProductsCsv,
  formatCsvUnit,
  parseProductsCsv,
  PRODUCT_CSV_COLUMNS,
  ProductCsvColumn,
  ProductCsvParseResult,
} from './catalogProductsCsv.utils';

export interface Props {
  catalogId: number;
}

const ACCEPTED_FILES = [
  '.csv, text/csv, application/vnd.ms-excel, application/csv, text/x-csv, application/x-csv, text/comma-separated-values, text/x-comma-separated-values',
];

/**
 * Spreadsheets save CSV files in UTF-8 or in Windows-1252 (Excel "CSV (séparateur : point-virgule)")
 */
const decodeCsvFile = async (file: File): Promise<string> => {
  const buffer = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    return new TextDecoder('windows-1252').decode(buffer);
  }
};

const CatalogProductsCsv = ({ catalogId }: Props) => {
  const { t } = useCamapTranslation({ t: 'catalog-products-csv' });

  const [parseResult, setParseResult] = React.useState<ProductCsvParseResult | null>(null);

  const { data, loading, error } = useCatalogProductsCsvQuery({
    variables: { catalogId },
    fetchPolicy: 'network-only',
  });
  // errors are displayed from importError, onError avoids an unhandled rejection
  const [importProducts, { data: importData, loading: importLoading, error: importError }] =
    useImportCatalogProductsMutation({ onError: () => undefined });

  const columnLabels = React.useMemo(
    () =>
      PRODUCT_CSV_COLUMNS.reduce(
        (labels, column) => ({ ...labels, [column]: t(`columns.${column}`) }),
        {} as Record<ProductCsvColumn, string>,
      ),
    [t],
  );

  // DropzoneArea calls onChange again whenever its identity changes : keep it stable
  const columnLabelsRef = React.useRef(columnLabels);
  columnLabelsRef.current = columnLabels;
  const onFileLoad = React.useCallback(async (files: File[]) => {
    if (files.length !== 1) return;
    const content = await decodeCsvFile(files[0]);
    setParseResult(parseProductsCsv(content, columnLabelsRef.current));
  }, []);

  if (error) return <ApolloErrorAlert error={error} />;
  if (loading || !data) return <CircularProgressBox />;

  const { catalog, catalogProductsForExport: exportedProducts } = data;

  const onExport = () => {
    const csv = buildProductsCsv(exportedProducts, columnLabels, window.location.origin);
    saveAs(
      new Blob([csv], { type: 'text/csv;charset=utf-8' }),
      `Export-produits-${catalog.name}-CAMAP.csv`,
    );
  };

  const onTryAgain = () => setParseResult(null);

  const onImport = async () => {
    if (!parseResult) return;
    await importProducts({
      variables: { catalogId, products: parseResult.products },
    });
  };

  const formatBoolean = (value: boolean) => (value ? t('yes') : t('no'));

  const renderExport = () => (
    <Box mb={4}>
      <Typography variant="h3" gutterBottom>
        {t('export.title')}
      </Typography>
      <Typography gutterBottom>{t('export.explanation')}</Typography>
      {exportedProducts.length === 0 ? (
        <Alert severity="info">{t('export.noProduct')}</Alert>
      ) : (
        <Button variant="contained" onClick={onExport}>
          {t('export.button', { count: exportedProducts.length })}
        </Button>
      )}
    </Box>
  );

  const renderImportResult = () => {
    if (!importData) return null;
    const { importedCount, warnings } = importData.importCatalogProducts;
    return (
      <Box>
        <Box mb={1}>
          <Alert severity="success">{t('import.success', { count: importedCount })}</Alert>
        </Box>
        {warnings
          .filter((warning) => warning.code === ProductImportWarningCode.IMAGE_NOT_FOUND)
          .map((warning) => (
            <Box key={warning.index} mb={1}>
              <Alert severity="warning">
                {t('import.imageNotFound', { line: parseResult?.lines[warning.index] })}
              </Alert>
            </Box>
          ))}
        <Button variant="outlined" href={`/contractAdmin/products/${catalogId}`}>
          {t('backToProducts')}
        </Button>
      </Box>
    );
  };

  const renderPreview = (result: ProductCsvParseResult) => (
    <>
      <Box mb={2}>
        {result.errors.map((csvError) => (
          <Box key={`${csvError.line}-${csvError.column}`} mb={1}>
            <AlertError
              message={t(`errors.${csvError.code}`, {
                line: csvError.line,
                value: csvError.value,
                column: columnLabels[csvError.column],
              })}
            />
          </Box>
        ))}
        {result.errors.length > 0 && <Alert severity="info">{t('import.fixErrors')}</Alert>}
      </Box>

      <Typography variant="h4" gutterBottom>
        {t('import.preview', { count: result.products.length })}
      </Typography>
      <Typography gutterBottom>{t('import.checkPreview')}</Typography>
      <TableContainer sx={{ mb: 2, maxHeight: 600 }}>
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              {PRODUCT_CSV_COLUMNS.map((column) => (
                <TableCell key={column}>{columnLabels[column]}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {result.products.map((product, index) => (
              <TableRow key={result.lines[index]}>
                <TableCell>{product.name}</TableCell>
                <TableCell>{product.price}</TableCell>
                <TableCell>{product.ref}</TableCell>
                <TableCell sx={{ whiteSpace: 'pre-wrap', minWidth: 250 }}>{product.desc}</TableCell>
                <TableCell>{product.vat}</TableCell>
                <TableCell>{product.qt}</TableCell>
                <TableCell>{formatCsvUnit(product.unitType)}</TableCell>
                <TableCell>{formatBoolean(product.organic)}</TableCell>
                <TableCell>{formatBoolean(product.bulk)}</TableCell>
                <TableCell>{formatBoolean(product.variablePrice)}</TableCell>
                <TableCell>{formatBoolean(product.active)}</TableCell>
                <TableCell>
                  {product.imageUrl && (
                    <img src={product.imageUrl} alt={product.name} style={{ maxWidth: 60 }} />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Box display="flex" gap={1}>
        <Button variant="outlined" onClick={onTryAgain} disabled={importLoading}>
          {t('import.tryAgain')}
        </Button>
        <LoadingButton
          variant="contained"
          onClick={onImport}
          loading={importLoading}
          disabled={result.errors.length > 0}
        >
          {t('import.confirm', { count: result.products.length })}
        </LoadingButton>
      </Box>
    </>
  );

  const renderImport = () => {
    if (importData) return renderImportResult();
    return (
      <>
        <Typography gutterBottom>{t('import.explanation')}</Typography>
        <Typography gutterBottom>{t('import.imageExplanation')}</Typography>
        {importError && (
          <Box mb={1}>
            <ApolloErrorAlert error={importError} />
          </Box>
        )}
        {parseResult?.fileError && (
          <Box mb={1}>
            <AlertError message={t(`fileErrors.${parseResult.fileError}`)} />
          </Box>
        )}
        {parseResult && !parseResult.fileError ? (
          renderPreview(parseResult)
        ) : (
          <DropzoneArea
            filesLimit={1}
            acceptedFiles={ACCEPTED_FILES}
            dropzoneText={t('import.dropzoneText')}
            getDropRejectMessage={(rejectedFile) =>
              t('import.dropReject', { fileName: rejectedFile.name })
            }
            onChange={onFileLoad}
          />
        )}
      </>
    );
  };

  return (
    <Card>
      <Box p={2}>
        <Box mb={2}>
          <Link href={`/contractAdmin/products/${catalogId}`}>{t('backToProducts')}</Link>
        </Box>
        <Typography variant="h2" gutterBottom>
          {t('title')} : {catalog.name}
        </Typography>
        {renderExport()}
        <Typography variant="h3" gutterBottom>
          {t('import.title')}
        </Typography>
        {renderImport()}
      </Box>
    </Card>
  );
};

export default CatalogProductsCsv;
