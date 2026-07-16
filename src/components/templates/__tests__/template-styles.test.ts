import { describe, it, expect } from 'vitest';
import { COLOR_MAP, SPACING_MAP, FONT_MAP, SECTION_TITLES } from '../shared/types';
import type { ThemeConfig, SectionType } from '@/types/resume';

describe('模板共享类型与映射', () => {
  it('COLOR_MAP 包含 6 种配色', () => {
    const schemes: ThemeConfig['colorScheme'][] = ['blue', 'green', 'gray', 'red', 'purple', 'black'];
    for (const scheme of schemes) {
      expect(COLOR_MAP[scheme]).toBeDefined();
      expect(COLOR_MAP[scheme].primary).toBeDefined();
      expect(COLOR_MAP[scheme].light).toBeDefined();
      expect(COLOR_MAP[scheme].text).toBeDefined();
    }
  });

  it('SPACING_MAP 包含 3 种间距', () => {
    const spacings: ThemeConfig['spacing'][] = ['compact', 'standard', 'spacious'];
    for (const spacing of spacings) {
      expect(SPACING_MAP[spacing]).toBeDefined();
      expect(SPACING_MAP[spacing].sectionGap).toBeGreaterThan(0);
      expect(SPACING_MAP[spacing].lineHeight).toBeGreaterThan(0);
    }
  });

  it('FONT_MAP 包含 3 种字体', () => {
    const fonts: ThemeConfig['font'][] = ['default', 'serif', 'mono'];
    for (const font of fonts) {
      expect(FONT_MAP[font]).toBeDefined();
      expect(FONT_MAP[font].heading).toBeDefined();
      expect(FONT_MAP[font].body).toBeDefined();
    }
  });

  it('SECTION_TITLES 包含 9 种模块类型', () => {
    const types: SectionType[] = ['personal', 'education', 'work', 'project', 'skill', 'award', 'certificate', 'summary', 'custom'];
    for (const type of types) {
      expect(SECTION_TITLES[type]).toBeDefined();
      expect(typeof SECTION_TITLES[type]).toBe('string');
    }
  });
});
