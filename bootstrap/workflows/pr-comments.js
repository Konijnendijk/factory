export const meta = {
  name: 'pr-comments',
  description: 'Apply authorized feedback to an existing factory-managed PR',
  phases: [{ title: 'Plan and reassess' }, { title: 'Implement and test' }],
  inputSchema: {
    type: 'object', required: ['task', 'maxSteps'], additionalProperties: false,
    properties: { task: { type: 'string' }, maxSteps: { type: 'integer', minimum: 1, maximum: 12 }, workType: { enum: ['task', 'spec'] } },
  },
};

// The poller acknowledges the comment first and edits that status after publishing.
return await workflow({ scriptPath: 'bootstrap/workflows/implementation.js' }, args);
