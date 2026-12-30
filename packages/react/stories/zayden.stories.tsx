// Stories for every component (CSF 3). They call the live public API through a local proxy when ZAYDEN_PROXY is set,
// so what you see is real chain data; nothing here is sample data.
import { AnswerCard, ExplainButton, HolderMapPanel, LiveChart, PreSignCard, TokenCard } from '../src/index';

const USDC_BASE = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const partner = { '--zayden-accent': '#ff5a1f', '--zayden-accent-fg': '#1a0a00', '--zayden-radius': '4px' } as const;

export default { title: 'Zayden', parameters: { layout: 'padded', backgrounds: { default: 'dark' } } };

export const Explain_Button = { render: () => <ExplainButton input={USDC_BASE} chainId={8453} /> };
export const Explain_Button_Link = { render: () => <ExplainButton input={USDC_BASE} chainId="base" mode="link" size="sm" label="Explain with Zayden" /> };
export const Answer_Card = { render: () => <AnswerCard input={USDC_BASE} chainId={8453} /> };
export const Answer_Card_Light = { render: () => <AnswerCard input={USDC_BASE} chainId={8453} theme="light" /> };
export const Token_Card = { render: () => <TokenCard token={USDC_BASE} chainId={8453} /> };
export const PreSign_Card_Unlimited_Approval = {
  render: () => <PreSignCard tx={{ chainId: 8453, to: USDC_BASE, from: '0x0000000000000000000000000000000000000001', data: `0x095ea7b3${'0'.repeat(24)}111111125421ca6dc452d289314280a0f8842a65${'f'.repeat(64)}` }} />,
};
export const PreSign_Card_Waiting = { render: () => <PreSignCard tx={null} /> };
export const Holder_Map_Panel = { render: () => <HolderMapPanel token={USDC_BASE} chain="base" /> };
// PEED, a coin on its DEEP Curve on Solana: the chart with the curve's marker, read live.
export const Live_Chart_Curve_Coin = { render: () => <LiveChart chain="solana" token="CBzRmZti7kHpVKLqH8qzJPtoZQ5tGfhn9e1GRi92deep" /> };
export const Live_Chart_Light = { render: () => <LiveChart chain="base" token={USDC_BASE} period="1h" theme="light" attribution={false} /> };
export const Partner_Brand = { render: () => <TokenCard token={USDC_BASE} chainId={8453} style={partner} attribution={false} /> };
