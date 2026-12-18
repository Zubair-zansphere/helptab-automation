import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { helptabEnv } from '../config/env.config.js';

export interface CustomerTestCase {
  id: string; requirement: string; module: string; feature: string; title: string;
  preconditions: string; testData: string; steps: string; expected: string;
  priority: 'Critical' | 'High' | 'Medium' | 'Low'; type: string; smoke: boolean;
}

const catalogue: CustomerTestCase[] = JSON.parse(
  readFileSync(resolve(helptabEnv.projectRoot, 'src/helptab/test-data/customer-test-cases.json'), 'utf8'),
);
const byId = new Map(catalogue.map((c) => [c.id, c]));

export function testCase(id: string): CustomerTestCase {
  const c = byId.get(id);
  if (!c) throw new Error(`Unknown test case id ${id} — not in sheet/HelpTab_Mobile_App_Test_Cases.xlsx`);
  return c;
}

/**
 * Title + tags for a workbook test case, preserving the original ID and title.
 *   @smoke      – Smoke (Y/N) = Y in the workbook
 *   @sanity     – Critical/High priority
 *   @regression – every case
 * Integration tags: @mocked-payment, @api-driven (technician side driven via API), @device (adb control).
 */
export function tc(id: string, ...extraTags: string[]): [string, { tag: string[]; annotation: { type: string; description: string }[] }] {
  const c = testCase(id);
  const tags = ['@regression', `@${c.id.split('-').slice(0, 2).join('-')}`];
  if (c.smoke) tags.push('@smoke');
  if (c.priority === 'Critical' || c.priority === 'High') tags.push('@sanity');
  return [
    `${c.id}: ${c.title}`,
    {
      tag: [...tags, ...extraTags],
      annotation: [
        { type: 'module', description: c.module },
        { type: 'expected', description: c.expected },
      ],
    },
  ];
}

export const allCustomerCases = () => [...catalogue];
