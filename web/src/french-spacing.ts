/**
 * French typographic spacing for publishable config copy (the Outlet
 * notes, source takeaways and audience lines rendered on the classement
 * page): the space before « : ; ? ! » and inside « guillemets » becomes a
 * no-break space, so a colon or a closing guillemet never starts a line.
 * The config keeps plain spaces — easier to read and edit — and the page
 * applies the rule at render time.
 */
export function frenchSpacing(text: string): string {
  return text.replace(/ ([:;?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
}
