import { describe, expect, it } from 'vitest';
import {
  firstSectionForWorkspace,
  navigationTargets,
  viewDefinition,
  sectionFromHash,
  workspaceForSection,
} from './workspaceNavigation';

describe('workspace navigation model', () => {
  it('maps every legacy section hash to its owning workspace', () => {
    expect(workspaceForSection('overview')).toBe('today');
    expect(workspaceForSection('analytics')).toBe('plan');
    expect(workspaceForSection('budgets')).toBe('plan');
    expect(workspaceForSection('transactions')).toBe('activity');
    expect(workspaceForSection('pipeline')).toBe('data');
    expect(workspaceForSection('settings')).toBe('data');
    expect(workspaceForSection('cards')).toBe('plan');
    expect(workspaceForSection('liabilities')).toBe('plan');
  });

  it('uses a stable entry section for each workspace', () => {
    expect(firstSectionForWorkspace('today')).toBe('overview');
    expect(firstSectionForWorkspace('activity')).toBe('transactions');
    expect(firstSectionForWorkspace('plan')).toBe('cash-plan');
    expect(firstSectionForWorkspace('insights')).toBe('insights');
    expect(firstSectionForWorkspace('data')).toBe('inbox');
  });

  it('accepts known hashes and rejects unknown targets', () => {
    expect(sectionFromHash('#transactions')).toBe('transactions');
    expect(sectionFromHash('#home')).toBe('overview');
    expect(sectionFromHash('#system')).toBe('inbox');
    expect(sectionFromHash('#settings')).toBe('settings');
    expect(sectionFromHash('#cards')).toBe('cards');
    expect(sectionFromHash('#budgets')).toBe('budgets');
    expect(sectionFromHash('#not-a-section')).toBeNull();
    expect(sectionFromHash('#%E0%A4%A')).toBeNull();
    expect(sectionFromHash('')).toBeNull();
  });

  it('lists every destination and view once for search, labelled with the sidebar wording', () => {
    const targets = navigationTargets();
    const trails = targets.map((target) => target.trail);
    expect(new Set(trails).size).toBe(trails.length);
    expect(trails).toContain('Plan › Safe to spend');
    expect(trails).toContain('Settings › Advanced');
    expect(targets.filter((target) => target.workspace)).toHaveLength(5);
  });

  it('scopes the period control per view', () => {
    expect(viewDefinition('overview')?.period).toBe('month');
    expect(viewDefinition('cards')?.period).toBe('as-of');
    expect(viewDefinition('pipeline')?.period).toBe('none');
  });
});
