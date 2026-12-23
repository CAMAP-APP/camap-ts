import { Alert, Box, Button, Card, CardContent, Grid, Link, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import { DOC_CLASSIC, DOC_VARIABLE } from './catalogForm.utils';

export interface CatalogTypeChoiceProps {
  vendorId: number;
}

const DocumentationLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} target="_blank" rel="noopener noreferrer" variant="body2">
    {children}
  </Link>
);

const ItemList = ({ items }: { items: string[] }) => (
  <Box component="ul" sx={{ mt: 0.5, mb: 2, pl: 3 }}>
    {items.map((item) => (
      <Typography key={item} component="li" variant="body2">
        {item}
      </Typography>
    ))}
  </Box>
);

interface TypeCardProps {
  title: string;
  description: string;
  createUrl: string;
  children: React.ReactNode;
}

const TypeCard = ({ title, description, createUrl, children }: TypeCardProps) => {
  const { t } = useCamapTranslation({ t: 'catalog-type-choice' });
  return (
    <Grid item xs={12} md={6}>
      <Card variant="outlined" sx={{ height: '100%' }}>
        <CardContent sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
          <Typography variant="h4" component="h2" gutterBottom>
            {title}
          </Typography>
          <Typography paragraph>{description}</Typography>
          <Box flexGrow={1}>{children}</Box>
          <Box mt={2}>
            <Button variant="contained" href={createUrl} aria-label={`${t('choose')} : ${title}`}>
              {t('choose')}
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Grid>
  );
};

/** Choix du type de contrat, avant la création d'un catalogue */
const CatalogTypeChoice = ({ vendorId }: CatalogTypeChoiceProps) => {
  const { t } = useCamapTranslation({ t: 'catalog-type-choice' });

  return (
    <Box maxWidth={1000} mx="auto" mb={4}>
      <Typography variant="h2" component="h1" gutterBottom>
        {t('title')}
      </Typography>
      <Grid container spacing={2}>
        <TypeCard
          title={t('classic')}
          description={t('classicDescription')}
          createUrl={`/contract/insert/${vendorId}/0`}
        >
          <Typography variant="subtitle2">{t('examples')}</Typography>
          <ItemList items={[t('classicExample')]} />
          <Typography variant="subtitle2">{t('availableOptions')}</Typography>
          <ItemList items={[t('absences')]} />
          <Alert severity="warning" variant="standard" sx={{ mb: 2 }}>
            {t('classicWarning')}
          </Alert>
          <DocumentationLink href={DOC_CLASSIC}>{t('classicDocumentation')}</DocumentationLink>
        </TypeCard>

        <TypeCard
          title={t('variable')}
          description={t('variableDescription')}
          createUrl={`/contract/insert/${vendorId}/1`}
        >
          <Typography variant="subtitle2">{t('examples')}</Typography>
          <ItemList items={[t('variableExample1'), t('variableExample2')]} />
          <Typography variant="subtitle2">{t('distribMin')}</Typography>
          <ItemList items={[t('distribMinRequired'), t('absences')]} />
          <Typography variant="subtitle2">{t('catalogMin')}</Typography>
          <ItemList items={[t('catalogMinDescription')]} />
          <DocumentationLink href={DOC_VARIABLE}>{t('variableDocumentation')}</DocumentationLink>
        </TypeCard>
      </Grid>
      <Box mt={3}>
        <Button variant="outlined" href="/contract/defineVendor">
          {t('backToSearch')}
        </Button>
      </Box>
    </Box>
  );
};

export default CatalogTypeChoice;
