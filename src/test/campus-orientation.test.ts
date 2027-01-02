import { beforeEach, expect, it, vi } from 'vitest';
// @ts-expect-error Static campus modules intentionally remain outside the bundler.
import { installLandscape } from '../../public/campus/orientation.js';

beforeEach(() => {
  document.body.innerHTML = '<section id="landscape-hint" hidden><p id="landscape-message"></p><button id="landscape-start">Open landscape</button><button id="landscape-continue">Continue in portrait</button></section>';
});

function phone(width = 390, height = 844) {
  return { innerWidth: width, innerHeight: height, matchMedia: () => ({ matches: true, addEventListener: vi.fn() }), addEventListener: vi.fn(), screen: { orientation: { addEventListener: vi.fn(), lock: vi.fn().mockResolvedValue(undefined) } } };
}

it('offers landscape on portrait phones and allows continuing without a lock', () => {
  installLandscape(document, phone());
  expect(document.getElementById('landscape-hint')).not.toHaveAttribute('hidden');
  document.getElementById('landscape-continue')?.click();
  expect(document.getElementById('landscape-hint')).toHaveAttribute('hidden');
});

it('does not cover an already landscape phone', () => {
  installLandscape(document, phone(844, 390));
  expect(document.getElementById('landscape-hint')).toHaveAttribute('hidden');
});

it('requests landscape only after tapping and handles unsupported locks', async () => {
  const win = phone();
  win.screen.orientation.lock.mockRejectedValue(new Error('Unsupported'));
  installLandscape(document, win);
  expect(win.screen.orientation.lock).not.toHaveBeenCalled();
  document.getElementById('landscape-start')?.click();
  await vi.waitFor(() => expect(document.getElementById('landscape-message')?.textContent).toContain('auto-rotate'));
  expect(win.screen.orientation.lock).toHaveBeenCalledWith('landscape');
  expect(document.getElementById('landscape-start')).not.toBeDisabled();
});