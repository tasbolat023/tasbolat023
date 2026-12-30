import React from 'react';
import { exportJSON } from '../lib/backup';
import { saveFile } from '../lib/export';
import { todayKZ } from '../lib/dates';
import { log } from '../lib/log';

// бір экрандағы қате бүкіл қосымшаны ағартып жібермесін
export default class Crash extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { log('Экранда қате шықты'); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="card m-3" data-crash>
        <b>Бұл бетте қате шықты</b>
        <p className="muted">Деректеріңіз өшкен жоқ. Басты бетке өтіңіз немесе қосымшаны қайта ашыңыз.</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn primary" onClick={() => { location.hash = '/dashboard'; location.reload(); }}>Басты бетке</button>
          <button className="btn" onClick={() => void saveFile(`tasbolat-${todayKZ()}.json`, exportJSON(), 'application/json')}>Көшірме жүктеу</button>
        </div>
      </div>
    );
  }
}
