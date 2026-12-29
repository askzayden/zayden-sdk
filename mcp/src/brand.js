// The Zayden banner for --help and --version, and the links every help screen carries.
// MARK is the Zayden kit 1.0.0 Z mark (zayden-mark-on-dark.svg) rendered to
// six lines of ASCII by ink coverage: a rendering of the kit file, not a redraw.

export const LINKS = {
  site: 'https://askzayden.xyz',
  docs: 'https://docs.askzayden.xyz/mcp/',
  status: 'https://status.gullylabs.xyz',
  support: 'team@gullylabs.xyz',
};

export const NPM_PACKAGE = '@askzayden/mcp';

export const MARK = ['=@@@@@@@@@@*', '       .*#*:', '     .+@@*.', '   .+@@*.', ' .+@@#:', '%@@@@@@@@@@-'];

const CSI = '\u001b[';

/** The banner only on a colour terminal: never with NO_COLOR, TERM=dumb, CI or a pipe. */
export function bannerOn(stream, env) {
  if (env.NO_COLOR !== undefined && env.NO_COLOR !== '') return false;
  if (env.TERM === 'dumb' || (env.CI ?? '') !== '') return false;
  return stream?.isTTY === true;
}

/** Six lines in the kit's blue and cyan, or '' when off. */
export function banner(on) {
  if (!on) return '';
  const blue = `${CSI}38;2;26;152;255m`;
  const cyan = `${CSI}38;2;8;230;240m`;
  const reset = `${CSI}0m`;
  const beside = [`${CSI}1mZayden${reset}`, `${cyan}MCP server${reset}`, '', `${cyan}site${reset}  askzayden.xyz`, `${cyan}docs${reset}  docs.askzayden.xyz/mcp`, ''];
  return MARK.map((row, i) => `  ${blue}${row.padEnd(12)}${reset}${beside[i] ? `  ${beside[i]}` : ''}`).join('\n') + '\n';
}

export const versionLine = (version) => `zayden-mcp ${version} · ${LINKS.docs}`;
