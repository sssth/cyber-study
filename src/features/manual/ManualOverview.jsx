import {translate} from '../../i18n/index.js';
import {manualSections} from './manualSections.js';

export default function ManualOverview() {
  return manualSections.map(({title,lines})=><section key={title}>
    <h3>{translate(title)}</h3>
    <ul>{lines.map(line=><li key={line}>{translate(line)}</li>)}</ul>
  </section>);
}
