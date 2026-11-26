import { useState } from 'react';
import AddData from './AddData.jsx';
import Analytics from '../public/Analytics.jsx';
import { Overview, Users, Establishments, Commodities, Submissions, PriceHistory, Reports, Logs, Settings } from './sections.jsx';

const TABS = [['overview', 'Dashboard', Overview], ['users', 'Users', Users], ['stores', 'Establishments', Establishments], ['commodities', 'Commodities', Commodities],
  ['data', 'Add / import data', AddData], ['submissions', 'Price submissions', Submissions], ['history', 'Price history', PriceHistory], ['analytics', 'Business analytics', Analytics],
  ['reports', 'Reports and exports', Reports], ['logs', 'Activity logs', Logs], ['settings', 'System settings', Settings]];

export default function Admin() {
  const [tab, setTab] = useState('overview'); const Cur = TABS.find((t) => t[0] === tab)[2];
  return (<div className="wrap admin"><nav className="side" aria-label="Admin">{TABS.map(([k, l]) => <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{l}</button>)}</nav>
    <section><Cur go={setTab} /></section></div>);
}
