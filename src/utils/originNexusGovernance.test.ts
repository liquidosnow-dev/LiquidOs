import { test } from 'vitest';
import assert from 'node:assert/strict';
import {
  INITIAL_ONX_WORK_ITEMS,
  JiraReadbackSnapshot,
  buildCapabilityDiscoveryMatrix,
  buildJiraCreateProjectPayload,
  canPromoteEvidenceState,
  evaluateLeadershipStages,
  evaluateOnxAcceptanceCriteria,
  validateNewWorkItemInput,
} from './originNexusGovernance';

test('evidence state transitions refuse premature promotion without proof', () => {
  const denyExecuted = canPromoteEvidenceState('IMPLEMENTED', 'EXECUTED', {
    codeImplemented: true,
    operationExecuted: false,
  });
  assert.equal(denyExecuted.allowed, false);

  const denyVerified = canPromoteEvidenceState('EXECUTED', 'VERIFIED', {
    codeImplemented: true,
    operationExecuted: true,
    independentReadbackPassed: false,
  });
  assert.equal(denyVerified.allowed, false);

  const allowVerified = canPromoteEvidenceState('EXECUTED', 'VERIFIED', {
    codeImplemented: true,
    operationExecuted: true,
    independentReadbackPassed: true,
  });
  assert.equal(allowVerified.allowed, true);
});

test('acceptance criteria evaluation never marks ONX established without live Jira read-back', () => {
  const unconfiguredReadback: JiraReadbackSnapshot = {
    checkedAt: 1000,
    configured: false,
    onxExists: false,
    kanIntact: true,
  };

  const result = evaluateOnxAcceptanceCriteria(unconfiguredReadback, INITIAL_ONX_WORK_ITEMS);
  assert.equal(result.projectEstablished, false);
  assert.equal(result.criteria[0].passed, false);
  assert.equal(result.criteria[0].evidenceState, 'PROPOSED');
  assert.equal(result.criteria[9].passed, false);
  assert.equal(result.passedCount, 8);

  const verifiedReadback: JiraReadbackSnapshot = {
    checkedAt: 2000,
    configured: true,
    onxExists: true,
    onxProjectType: 'software',
    onxWorkflowStatuses: ['Backlog', 'Ready', 'In Progress', 'Done'],
    kanIntact: true,
    kanProjectName: 'KAN — Liquids',
  };
  const verified = evaluateOnxAcceptanceCriteria(verifiedReadback, INITIAL_ONX_WORK_ITEMS);
  assert.equal(verified.projectEstablished, true);
  assert.equal(verified.passedCount, 10);
});

test('capability discovery accurately separates Atlassian createProject from Jira Software REST v3', () => {
  const unconfigured = buildCapabilityDiscoveryMatrix(false);
  const homeCap = unconfigured.find((c) => c.id === 'cap-atlassian-home');
  const restCap = unconfigured.find((c) => c.id === 'cap-jira-rest-v3');
  assert.equal(homeCap?.supportedForOnxJira, false);
  assert.equal(homeCap?.status, 'Incompatible Object');
  assert.equal(restCap?.supportedForOnxJira, true);
  assert.equal(restCap?.status, 'Requires Credentials');

  const payload = buildJiraCreateProjectPayload();
  assert.equal(payload.key, 'ONX');
  assert.equal(payload.name, 'ORIGIN NEXUS');
  assert.equal(payload.projectTypeKey, 'software');
});

test('leadership stages and work item input validator enforce integrity constraints', () => {
  const stages = evaluateLeadershipStages({
    checkedAt: 1000,
    configured: false,
    onxExists: false,
    kanIntact: true,
  });
  assert.equal(stages.length, 8);
  assert.equal(stages[4].evidenceState, 'IMPLEMENTED');
  assert.equal(stages[5].evidenceState, 'PROPOSED');

  assert.equal(
    validateNewWorkItemInput({
      title: 'Wire ONX traceability webhook',
      workstream: 'flowstate',
      type: 'Task',
      priority: 'P1',
      commitOrPrRef: 'ONX-12/webhook',
    }).ok,
    true
  );

  assert.equal(
    validateNewWorkItemInput({
      title: 'ab',
      workstream: 'flowstate',
      type: 'Task',
      priority: 'P1',
    }).ok,
    false
  );

  assert.equal(
    validateNewWorkItemInput({
      title: 'Valid title here',
      workstream: 'invalid_ws',
      type: 'Task',
      priority: 'P1',
    }).ok,
    false
  );
});
