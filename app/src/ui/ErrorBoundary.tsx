/** 哪一页画不出来，换成一句话和一条出路，不让整个 App 白屏。换了地址就再试一次 */
import { Component, type ReactNode } from 'react';
import { common } from '../copy';
import { Btn } from '.';

interface Props { /** 现在的地址 */ at: string; /** 点「回岛上」：清掉可能坏了的东西，再回首页 */ onHome(): void; children: ReactNode }
export class ErrorBoundary extends Component<Props, { broke: boolean }> {
  state = { broke: false };
  static getDerivedStateFromError() { return { broke: true }; }
  componentDidUpdate(old: Props) { if (this.state.broke && old.at !== this.props.at) this.setState({ broke: false }); }
  render() {
    if (!this.state.broke) return this.props.children;
    return (
      <main className="page" role="alert" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18, minHeight: '100dvh', textAlign: 'center' }}>
        <h1 className="h2">{common.broke}</h1>
        <Btn kind="primary" onClick={() => { this.props.onHome(); this.setState({ broke: false }); }}>{common.toHome}</Btn>
      </main>
    );
  }
}
