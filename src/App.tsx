import { useEffect, useState } from 'react';

type Tab = 'pulse' | 'ideas' | 'antihype' | 'profile';
type Tone = 'cynic' | 'trader' | 'brief';

const DIGEST: Record<Tone, string[]> = {
  cynic: [
    'ЦБ снова намекнул, что дешевых денег не будет — оптимисты в закредитованных компаниях грустят.',
    'Экспорт прибавил +2.4%, но логистика съедает маржу быстрее, чем растут отчеты.',
  ],
  trader: [
    'Ставку держат жесткой — кэш и фонды ликвидности пока спокойнее плечей.',
    'Экспортеры бодрятся (+2.4%), но в перегретые бумаги на хаях лучше не залетать.',
  ],
  brief: [
    'Жесткая ДКП сохраняется.',
    'Экспорт: +2.4% за период.',
    'Повышенная волатильность в сырьевом секторе.',
  ],
};

export function App() {
  const [tab, setTab] = useState<Tab>('pulse');
  const [tone, setTone] = useState<Tone>('brief');

  useEffect(() => {
    const tg = (window as any).Telegram?.WebApp;
    if (tg) {
      tg.ready();
      tg.expand();
    }
  }, []);

  return (
    <div style={{ background: '#0f172a', color: '#f8fafc', minHeight: '100vh', padding: '16px 16px 80px', fontFamily: 'sans-serif' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>AntiHype • Пульс</h2>
        <span style={{ fontSize: 12, color: '#34d399', background: '#064e3b', padding: '4px 8px', borderRadius: 8 }}>MVP</span>
      </header>

      {tab === 'pulse' && (
        <div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            {[
              { id: 'cynic', label: 'Циничный аналитик' },
              { id: 'trader', label: 'Друг-трейдер' },
              { id: 'brief', label: 'За 15 сек' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setTone(item.id as Tone)}
                style={{
                  flex: 1,
                  padding: '8px 6px',
                  borderRadius: 10,
                  border: 'none',
                  fontSize: 12,
                  cursor: 'pointer',
                  background: tone === item.id ? '#10b981' : '#1e293b',
                  color: tone === item.id ? '#0f172a' : '#cbd5e1',
                  fontWeight: 600,
                }}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div style={{ background: '#1e293b', padding: 16, borderRadius: 14 }}>
            <h3 style={{ marginTop: 0, fontSize: 16 }}>Главное за сегодня</h3>
            <ul style={{ paddingLeft: 18, margin: 0, lineHeight: 1.5, color: '#e2e8f0' }}>
              {DIGEST[tone].map((line, i) => (
                <li key={i} style={{ marginBottom: 8 }}>{line}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {tab === 'ideas' && (
        <div style={{ background: '#1e293b', padding: 16, borderRadius: 14 }}>
          <h3 style={{ marginTop: 0 }}>Идеи рынка</h3>
          <p style={{ color: '#94a3b8', fontSize: 14 }}>Здесь появятся карточки бумаг на покупку и продажу с аргументами и рисками.</p>
        </div>
      )}

      {tab === 'antihype' && (
        <div style={{ background: '#1e293b', padding: 16, borderRadius: 14 }}>
          <h3 style={{ marginTop: 0 }}>Анти-хайп радар</h3>
          <p style={{ color: '#94a3b8', fontSize: 14 }}>Фильтры «Тихая паника» и «Перегретый консенсус» подключатся к бэкенду.</p>
        </div>
      )}

      {tab === 'profile' && (
        <div style={{ background: '#1e293b', padding: 16, borderRadius: 14 }}>
          <h3 style={{ marginTop: 0 }}>Профиль</h3>
          <p style={{ color: '#94a3b8', fontSize: 14 }}>Настройки рынков, утреннего брифинга и Pro-доступа.</p>
        </div>
      )}

      <nav style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: '#1e293b', display: 'flex', borderTop: '1px solid #334155' }}>
        {[
          { id: 'pulse', label: 'Пульс' },
          { id: 'ideas', label: 'Идеи' },
          { id: 'antihype', label: 'Анти-хайп' },
          { id: 'profile', label: 'Профиль' },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id as Tab)}
            style={{
              flex: 1,
              padding: '14px 0',
              background: 'transparent',
              border: 'none',
              color: tab === item.id ? '#10b981' : '#94a3b8',
              fontWeight: tab === item.id ? 700 : 400,
              cursor: 'pointer',
            }}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </div>
  );
}

export default App;