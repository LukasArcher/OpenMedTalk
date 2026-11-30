import license from '../../../../packages/geography/license.v1.json';
import { Label, Page } from '../components/ui';
export default function MapLicense() {
  return (
    <Page title="Unicode CLDR 48">
      <Label>{license.text}</Label>
    </Page>
  );
}
