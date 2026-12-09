import {useEffect, useState} from 'react';
import bundled from './使用建议.md?raw';
import {parseUsageTips} from './usageTips.js';
import {guideLibrary} from '../context.js';

function parse(source) {
  return {pages: parseUsageTips(source), library: guideLibrary(source)};
}

const defaults = parse(bundled);
let reading;
export function useGuideManuscript() {
  const [document, setDocument] = useState(null);
  useEffect(() => {
    let active = true;
    reading ??= Promise.resolve().then(() => window.cyberStudy?.readUsageTips?.())
      .then(source => {
        if (typeof source !== 'string') return defaults;
        const local = parse(source);
        return {...local, library: new Map([...defaults.library, ...local.library])};
      })
      .catch(() => defaults);
    reading.then(value => { if (active) setDocument(value); });
    return () => { active = false; };
  }, []);
  return document ?? {pages: null, library: defaults.library};
}
