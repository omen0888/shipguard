import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Heading,
  Inline,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Text,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const verdictAppearance = {
  Ready: 'success',
  'Almost ready': 'inprogress',
  'Not ready': 'removed',
  Blocked: 'removed',
};

const App = () => {
  const [audit, setAudit] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    invoke('getAudit')
      .then((result) => {
        if (result?.error) setError(result.error);
        else setAudit(result?.audit || null);
      })
      .catch((e) => setError(e.message || 'ShipGuard could not run the audit.'));
  }, []);

  if (error) {
    return (
      <SectionMessage appearance="error" title="ShipGuard audit failed">
        <Text>{error}</Text>
      </SectionMessage>
    );
  }

  if (!audit) {
    return (
      <Inline space="space.100" alignBlock="center">
        <Spinner />
        <Text>Auditing this issue for ship-readiness...</Text>
      </Inline>
    );
  }

  return (
    <Stack space="space.150">
      <Inline space="space.100" alignBlock="center">
        <Heading size="medium">{audit.score}/100</Heading>
        <Lozenge appearance={verdictAppearance[audit.verdict] || 'default'}>
          {audit.verdict}
        </Lozenge>
      </Inline>
      <Text>
        Status: {audit.status} - Assignee: {audit.assignee || 'Unassigned'}
      </Text>

      {audit.blockers.length > 0 && (
        <SectionMessage appearance="error" title="Blocked - do not ship">
          {audit.blockers.map((b) => (
            <Text key={b.key}>
              {b.key} "{b.summary}" ({b.status})
            </Text>
          ))}
        </SectionMessage>
      )}

      {audit.gaps.length > 0 ? (
        <Stack space="space.100">
          <Heading size="small">Gaps to fix</Heading>
          {audit.gaps.map((gap) => (
            <Text key={gap.id}>
              - {gap.label} (-{gap.pointsLost} pts): {gap.fix}
            </Text>
          ))}
        </Stack>
      ) : (
        <SectionMessage appearance="success" title="No gaps found">
          <Text>
            Description, acceptance criteria, owner, status and links all
            check out.
          </Text>
        </SectionMessage>
      )}

      {audit.risks.length > 0 && (
        <Stack space="space.100">
          <Heading size="small">Risks to confirm</Heading>
          {audit.risks.map((risk) => (
            <Text key={risk}>- {risk}</Text>
          ))}
        </Stack>
      )}

      <Text>
        Ask the ShipGuard Rovo agent "Audit {audit.key} before we ship it"
        for the same audit in chat, or audit the whole project before a
        release.
      </Text>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
