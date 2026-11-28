import { Component, createRef, type ReactNode } from 'react';
import { Button } from './primitives/Button';

/** A failed lazy download must leave a way back to the already loaded game. */
export class ScreenBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  private heading = createRef<HTMLHeadingElement>();

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.heading.current?.focus();
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="screen-message" role="alert">
      <h1 ref={this.heading} tabIndex={-1}>화면을 열지 못했어요</h1>
      <p>연결을 확인한 뒤 다시 불러와 주세요.</p>
      <div className="screen-message-actions">
        <Button onClick={() => window.location.reload()}>다시 불러오기</Button>
        <Button variant="secondary" onClick={() => this.setState({ failed: false })}>처음 화면으로</Button>
      </div>
    </main>;
  }
}
