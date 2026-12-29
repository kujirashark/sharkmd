import { FilePlus2, FileText, FolderOpen, Import } from 'lucide-react';
import { useT } from '../i18n/use-translation';
import './Welcome.css';

export function Brand() {
  return (
    <span className="brand">
      <svg viewBox="0 0 80 64" fill="none" aria-hidden="true">
        <path fill="var(--fin)" d="M4 45C22 40 20 12 61 3c3-.7 4 1 2 4-9 12-10 25-4 37C39 44 30 27 4 45Z" />
        <path fill="var(--fin-light)" d="M4 45C22 40 20 12 61 3 38 15 42 26 32 37 23 35 14 38 4 45Z" />
        <path fill="var(--fin)" d="M2 52C30 24 48 66 78 40 55 77 28 39 2 52Z" />
        <path fill="var(--fin-light)" d="M10 57C25 49 36 59 48 60 33 65 23 55 10 57Z" />
      </svg>
      <span>shark<span>md</span></span>
    </span>
  );
}

/** 远岸和近处的波纹共用一条水平线，日夜配色随应用主题切换。 */
function Seascape() {
  return (
    <svg className="seascape" viewBox="0 0 1440 320" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="water" x2="0" y2="1">
          <stop stopColor="var(--horizon)" />
          <stop offset="1" stopColor="var(--sea)" />
        </linearGradient>
        <radialGradient id="sunlight">
          <stop stopColor="var(--sun)" stopOpacity=".48" />
          <stop offset="1" stopColor="var(--sun)" stopOpacity="0" />
        </radialGradient>
        <path id="gull" d="M0 0q10-3 17 6 4-10 15-11-10 4-14 15Q10 1 0 0Z" />
      </defs>
      <ellipse cx="296" cy="172" rx="234" ry="168" fill="url(#sunlight)" />
      <circle cx="296" cy="155" r="41" fill="var(--sun)" />
      <g fill="var(--cloud)">
        <path d="M0 110Q40 88 92 105q38-3 60 13h61l-213 5ZM222 140h47q15-13 50-3l33 4h96l-226 3Z" />
        <path d="M1250 73h37q45-27 86-11 36-32 67-32v50ZM899 132h92q19-8 31-6 17-13 51-5 27-1 39 11Z" />
      </g>
      <g fill="var(--gulls)">
        <use href="#gull" transform="translate(158 57) rotate(7) scale(.96)" />
        <use href="#gull" transform="translate(204 82) rotate(-11) scale(.62)" />
        <use href="#gull" transform="translate(236 59) rotate(-8) scale(.46)" />
        <use href="#gull" transform="translate(1038 102) rotate(12) scale(.48)" />
        <use href="#gull" transform="translate(1070 90) rotate(-9) scale(.65)" />
      </g>
      <path fill="var(--hill-far)" d="M0 128l90 17 53-3 97 31 116 1 46-7 37 2 56 13H0ZM922 182l110-18 73-3 123-37 36 2 59-16 117 23v49Z" />
      <path fill="var(--hill)" d="M0 103l42 10 41 23 22 2 36 16 41 8 72 21H0ZM1138 183l78-17 36-18 81-12 39-21 32-8 36-19v95Z" />
      <path fill="url(#water)" d="M0 180q210-2 379 0t349 0 362 0 350 0v140H0Z" />
      <path fill="var(--sun)" opacity=".8" d="M231 181h128l-65 4 59 3-95 3 72 4-60 3 31 2-82 4 54-6-43-3 40-4-70-3 64-3Z" />
      <path fill="var(--swell)" opacity=".58" d="M0 175q148 24 246 35c125 15 240-18 414-4s302 10 440-4 226-22 340-5v123H0Z" />
      <g transform="translate(1158 213)">
        <path d="M-52 0H43L33 10h-64Z" fill="var(--boat)" />
        <path d="M-5-5V-99L-59-5Z" fill="var(--sail)" />
        <path d="M-5-99q-14 58-54 94Z" fill="var(--sail-shadow)" />
        <path d="M1-5V-86Q30-52 35-5Z" fill="var(--sail)" />
        <path d="M1-86Q30-52 35-5H23Q22-43 1-86Z" fill="var(--sail-shadow)" />
        <path d="M-2-102V0" stroke="var(--boat)" strokeWidth="1.5" />
        <path d="M-2-102l-20 5 20 4Z" fill="#fa9870" />
        <path d="M-64 13h115l-80 4 45 3-25 4" fill="var(--boat)" opacity=".34" />
      </g>
      <path fill="var(--swell)" d="M0 227c188-68 343 65 583 15s305-8 471-6 228-38 386-15v99H0Z" />
      <path fill="var(--wave)" d="M0 214c136 73 242 32 396 40s270 44 457 7 272 34 587-38v97H0Z" />
      <path fill="var(--wave-front)" d="M0 266c247-38 397 75 644 22s436 57 796-24v56H0Z" />
      <g stroke="var(--foam)" strokeWidth="2.2" strokeLinecap="round" fill="none">
        <path d="M36 190h91m16 0h14m276 3h90m-136 4h24m416-7h51m-18 5h81m363-7h85M67 221h41m126-4h77m-44 7h109m-156 5h18m265 9h76m111-18h80m13 0h23m204 17h61m-23-6h50m-10-6h39m31 0h60m8 0h14m74 18h56" />
        <path opacity=".6" d="M18 280q49-4 91 1m67-26h86m-51 6h16m198 21h53m12 0h13m189-12h84m48-14h49m53 44h159m221-36q44-3 93-16" />
      </g>
    </svg>
  );
}

interface WelcomeProps {
  onNew: () => void;
  onOpen: () => void;
  onChooseDir: () => void;
}

export function Welcome({ onNew, onOpen, onChooseDir }: WelcomeProps) {
  const t = useT();
  const actions = [
    { label: t('menu.file.new'), icon: FilePlus2, keys: 'Ctrl+N', run: onNew },
    { label: t('welcome.open'), icon: FileText, keys: 'Ctrl+O', run: onOpen },
    { label: t('welcome.folder'), icon: FolderOpen, keys: 'Ctrl+Shift+O', run: onChooseDir },
  ];
  return (
    <div className="welcome">
      <section>
        <h1><Brand /></h1>
        <p>{t('welcome.subtitle')}</p>
        <div className="welcome-actions">
          {actions.map(({ label, icon: Icon, keys, run }) => (
            <button key={keys} onClick={run} aria-label={label}>
              <span className="action-icon"><Icon size={24} /></span>
              <span>{label}<kbd>{keys.replaceAll('+', ' + ')}</kbd></span>
            </button>
          ))}
        </div>
        <div className="drop-hint"><Import size={16} />{t('welcome.drop')}</div>
      </section>
      <Seascape />
    </div>
  );
}
