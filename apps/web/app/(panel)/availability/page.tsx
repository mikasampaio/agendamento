import { CatalogManager } from '../_components/catalog/catalog-manager';

export const metadata = { title: 'Expedientes | Barbearia' };

export default function AvailabilityPage() {
  return <CatalogManager view="availability" />;
}
