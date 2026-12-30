import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import i18n from '../i18n';
import { MenuBar } from './MenuBar';

const language = i18n.language;
afterEach(async () => {
  await i18n.changeLanguage(language);
});

it.each([
  ['zh-CN', '帮助', '关于 sharkmd', '作者：kujirashark'],
  ['en-US', 'Help', 'About sharkmd', 'Author: kujirashark'],
])('打开关于窗口时显示作者署名：%s', async (locale, help, title, author) => {
  await i18n.changeLanguage(locale);
  const noop = vi.fn();
  render(
    <MenuBar
      editor={null}
      activeId={null}
      onAction={noop}
      onSave={noop}
      onCloseTab={noop}
      onChooseDir={noop}
      onOpenFile={noop}
      showSidebar={false}
      showOutline={false}
      onToggleSidebar={noop}
      onToggleOutline={noop}
      onOpenFind={noop}
      spellcheckEnabled={false}
      onToggleSpell={noop}
      onCheckUpdate={noop}
    />,
  );
  fireEvent.click(screen.getByText(help));
  fireEvent.click(screen.getByText(title));
  const dialog = screen.getByRole('dialog', { name: title });
  expect(within(dialog).getByText(author)).toBeVisible();
  expect(dialog).toHaveTextContent('MIT License');
});
