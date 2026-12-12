import { defineMeta } from '../meta';

export default defineMeta({
  id: 'integration-card',
  name: 'IntegrationCard',
  category: 'Patterns',
  status: 'stable',
  since: '1.3.0',
  description:
    'An app or service that can be connected to the product: its icon, what it does, whether it is connected, and a switch to connect or disconnect.',
  imports: [{ name: 'IntegrationCard', from: '@ds/react' }],
  whenToUse: [
    'On an integrations or apps page, one card per app.',
    'To let people connect a service such as a calendar or chat tool.',
  ],
  whenNotToUse: [
    { text: 'For a single setting inside an account page.', alternative: 'SettingsList' },
    { text: 'For a plan or price.', alternative: 'PricingCard' },
  ],
  anatomy: [
    {
      name: 'Icon',
      selector: '.ds-integration-card__icon',
      description: 'The app’s logo or an icon.',
    },
    { name: 'Name', selector: '.ds-card__title', description: 'The app name.' },
    {
      name: 'Status',
      selector: '.ds-integration-card__state',
      description: 'Connected or not connected.',
    },
    {
      name: 'Switch',
      selector: '.ds-switch__track',
      description: 'Connects or disconnects the app.',
    },
    {
      name: 'Description',
      selector: '.ds-card__description',
      description: 'What connecting it does.',
    },
    {
      name: 'Actions',
      selector: '.ds-card__footer',
      description: 'Further actions, e.g. Configure.',
      optional: true,
    },
  ],
  options: [
    {
      prop: 'connected',
      title: 'Connection',
      values: [
        { value: 'false', meaning: 'Default. Not connected; the switch is off.' },
        { value: 'true', meaning: 'Connected; the card gets a success border.' },
      ],
    },
  ],
  states: [
    { name: 'Not connected', meaning: 'The app is not linked.', trigger: 'connected is false.' },
    {
      name: 'Connected',
      meaning: 'The app is linked and its status shows.',
      trigger: 'connected is true.',
    },
    {
      name: 'Focus',
      meaning: 'Focus ring on the switch.',
      trigger: ':focus-visible on the switch.',
    },
  ],
  behavior: [
    {
      topic: 'Connecting',
      text: 'Turning the switch calls onConnectedChange; your handler should start the connection and update the state.',
    },
    {
      topic: 'Controlled',
      text: 'The state is controlled by connected; the card does not change it on its own.',
    },
  ],
  content: [
    'Name the app as it is known to people, e.g. "Slack".',
    'Describe what connecting does, e.g. "Post updates to a channel".',
  ],
  guidelines: [
    {
      do: 'Show the connection state in words and with the switch.',
      dont: 'Show only the switch.',
      why: 'The state should not depend on reading the switch position alone.',
    },
    {
      do: 'Explain what connecting gives access to.',
      dont: 'Connect without saying what data is shared.',
      why: 'People should know what they are allowing before they switch it on.',
    },
    {
      do: 'Put disconnect and configure options in the footer.',
      dont: 'Hide the disconnect option behind a menu only.',
      why: 'Leaving an integration should be as easy as joining it.',
    },
  ],
  accessibility: {
    role: 'article, named by the app name; the switch is named "Connect {name}".',
    keyboard: [
      { keys: 'Tab', action: 'Moves to the switch and then the actions.' },
      { keys: 'Space', action: 'Turns the switch on or off.' },
    ],
    aria: [{ attribute: 'aria-label', when: 'On the switch: "Connect {name}".' }],
    focus: 'The switch and actions show their own focus rings.',
    wcag: [
      {
        criterion: '1.4.1 Use of Color',
        how: 'Status is written out as text, not only shown by colour.',
      },
      { criterion: '4.1.2 Name, Role, Value', how: 'The switch states its name and on/off value.' },
    ],
    notes: ['The app icon is decorative; the name carries the meaning.'],
  },
  examples: [
    {
      id: 'basic',
      title: 'Connected app',
      description: 'A connected app with a configure action.',
      code: `import { Button, IntegrationCard } from '@ds/react';

<IntegrationCard
  name="Slack"
  description="Post updates to a channel."
  icon={<SlackLogo />}
  connected
  onConnectedChange={setConnected}
  actions={<Button size="small" variant="secondary" appearance="outline">Configure</Button>}
/>`,
    },
    {
      id: 'available',
      title: 'Available app',
      description: 'An app that is not connected yet.',
      code: `import { IntegrationCard } from '@ds/react';

<IntegrationCard name="Google Calendar" description="Show meetings on your planner." icon={<CalendarIcon />} connected={false} onConnectedChange={connect} />`,
    },
    {
      id: 'grid',
      title: 'In a grid',
      description: 'Cards side by side, each with its own switch.',
      code: `import { IntegrationCard } from '@ds/react';

<div style={{ display: 'grid', gap: 24, gridTemplateColumns: 'repeat(auto-fit, minmax(16rem, 1fr))' }}>
  {apps.map((app) => <IntegrationCard key={app.name} {...app} />)}
</div>`,
    },
  ],
  tokenPrefixes: ['--integration-card-'],
  related: [
    { id: 'card', relation: 'The surface this builds on.' },
    { id: 'settings-list', relation: 'For on/off settings inside an account page.' },
  ],
  changelog: [{ version: '1.3.0', date: '2026-10-15', changes: ['New component.'] }],
});
