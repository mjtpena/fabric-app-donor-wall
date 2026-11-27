import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  title: 'Donor Wall: charity gala sponsorships, exclusivity & obligations',
  persona: 'demo-lead',
  scenes: [
    {
      id: 'hook',
      say: [
        'Charity gala spreadsheets let two banks book the same exclusive slot and hide sixty-day overdue invoices until print week.',
        'Donor Wall turns every sponsor into an engraved brass plaque tied to live exclusivity, deliverables, and payment ageing.',
      ],
      async run(h) {
        await h.goto('/', 'demo-lead');
        await h.pause(1800);
      },
    },
    {
      id: 'today-and-patina',
      say: [
        'Today surfaces the four issues that need action now: a Platinum Banking overlap, a sixty-one-day overdue invoice, late logos, and the gap to target.',
        'Clicking Crescent Energy switches to the Ageing lens, where the overdue plaque has dulled to a green-brown patina.',
      ],
      async run(h) {
        await h.click(h.page.getByRole('button', { name: /Crescent Energy invoice/ }));
        await h.pause(1800);
      },
    },
    {
      id: 'lenses-and-owner',
      say: [
        'Switching to the Category lens highlights the exclusivity conflict at the top of the wall.',
        'View as Owner filters the wall down to a single relationship manager so every owner sees their own plaques and benefit ticks.',
      ],
      async run(h) {
        await h.click(h.page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Category/ }));
        await h.pause(1200);
        await h.click(h.page.getByRole('radiogroup', { name: 'View as' }).getByRole('radio', { name: /Owner/ }));
        await h.pause(1400);
      },
    },
    {
      id: 'engraver-rules',
      say: [
        'In the Engraver tool, live rules guard every tier before a pledge is saved.',
        'A pledge below the Gold minimum is blocked with the exact dollar gap, while one within ten percent of Platinum triggers an upgrade nudge.',
      ],
      async run(h) {
        await h.goto('/engraver', 'demo-lead');
        await h.fill(h.page.getByLabel('Organisation'), 'Summit Wealth Partners');
        await h.fill(h.page.getByLabel('Industry category'), 'Advisory');
        await h.fill(h.page.getByLabel('Pledged amount ($)'), '18000');
        await h.pause(1400);
        await h.fill(h.page.getByLabel('Pledged amount ($)'), '37000');
        await h.pause(1600);
      },
    },
    {
      id: 'receipt-book',
      say: [
        'In the Receipt Book, each printable receipt deducts the fair value of gala seats from the pledge to show the net tax-deductible gift.',
        'Tiers, exclusivity, tables, ageing, and receipts stay in lockstep on Microsoft Fabric.',
      ],
      async run(h) {
        await h.goto('/receipts', 'demo-lead');
        await h.pause(2000);
      },
    },
  ],
};
