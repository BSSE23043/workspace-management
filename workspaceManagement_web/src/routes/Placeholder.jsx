import { Page } from '../components/layout/AppShell';
import { Card, EmptyState } from '../components/ui';

// Stand-in for portal pages that are implemented in a later step.
const Placeholder = ({ title, mirrors, step }) => (
  <Page title={title} subtitle={`Web version of the mobile ${mirrors}`}>
    <Card>
      <EmptyState
        icon="settings"
        title="Coming in a later step"
        message={`This page is built in step ${step} of the web client.`}
      />
    </Card>
  </Page>
);

export default Placeholder;
