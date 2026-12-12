import { isWideLayout } from './prism-layout';

test('the control and the Comparaison button share a row from the web’s sm breakpoint', () => {
  expect(isWideLayout(393)).toBe(false);
  expect(isWideLayout(639)).toBe(false);
  expect(isWideLayout(640)).toBe(true);
  expect(isWideLayout(820)).toBe(true);
});
