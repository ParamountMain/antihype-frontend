import { useEffect, useState } from 'react';
type Tab = 'pulse' | 'ideas' | 'antihype' | 'profile';
type Tone = 'cynic' | 'trader' | 'brief';
type RadarFilter = 'all' | 'quiet_panic' | 'overheated_consensus';

interface PulseResponse {
  tone: Tone;
  headline: string;
  bullets: string[];
}

interface IdeaItem {
  ticker: string;
  name: string;
  side: 'buy' | 'avoid' | 'watch';
  thesis: string;
  risk: string;
}

interface RadarSignal {
  ticker: string;
  name: string;
  category: 'quiet_panic' | 'overheated_consensus';
  summary: string;
}

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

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

const FALLBACK_IDEAS: IdeaItem[] = [
  {
    ticker: 'CASH',
    name: 'Фонды денежного рынка',
    side: 'buy',
    thesis: 'Высокая доходность при минимальной волатильности на фоне жесткой ставки.',
    risk: 'Снижение доходности при неожиданном смягчении риторики регулятора.',
  },
  {
    ticker: 'HYPE',
    name: 'Перегретый консенсус-актив',
    side: 'avoid',
    thesis: 'В цене уже заложены идеальные сценарии, тогда как маржинальность под давлением.',
    risk: 'Резкая переоценка вниз при любом слабом квартальном отчете.',
  },
];

const FALLBACK_RADAR: RadarSignal[] = [
  {
    ticker: 'SBER',
    name: 'Сбер / Банковский сектор',
    category: 'overheated_consensus',
    summary: 'Все ждут стабильно высоких результатов — любые признаки замедления кредитования будут бить по ожиданиям.',
  },
  {
    ticker: 'PLZL',
    name: 'Золотодобытчики',
    category: 'quiet_panic',
    summary: 'Котировки нервничают на фоне колебаний цен и издержек, хотя фундаментальная поддержка остается.',
  },
];

const SIDE_META: Record<IdeaItem['side'], { label: string; bg: string; color: string }> = {
  buy: { label: 'ПОКУПКА', bg: '#064e3b', color: '#34d399' },
  avoid: { label: 'ИЗБЕГАТЬ', bg: '#7f1d1d', color: '#fca5a5' },
  watch: { label: 'НАБЛЮДАТЬ', bg: '#78350f', color: '#fcd34d' },
};

const CATEGORY_META: Record<RadarSignal['category'], { label: string; bg: string; color: string }> = {
  quiet_panic: { label: 'Тихая паника', bg: '#1e3a8a', color: '#93c5fd' },
  overheated_consensus: { label: 'Перегретый консенсус', bg: '#7c2d12', color: '#fdba74' },
};

export function App() {
  const [tab, setTab] = useState<Tab>('pulse');
  const [tone, setTone] = useState<Tone>('brief');
  const [radarFilter, setRadarFilter] = useState<RadarFilter>('all');

  const [headline, setHeadline] = useState('Главное за сегодня');
  const [bullets, setBullets] = useState<string[]>(DIGEST.brief);
  const [ideas, setIdeas] = useState<IdeaItem[]>(FALLBACK_IDEAS);
  const [radar, setRadar] = useState<RadarSignal[]>(FALLBACK_RADAR);
  const [apiOnline, setApiOnline] = useState<boolean>(false);

  useEffect(() => {
    const tg = (window as any).Telegram?.WebApp;
    if (tg) {
      tg.ready();
      tg.expand();
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/api/pulse?tone=${tone}`)
      .then((res) => {
        if (!res.ok) throw new Error('HTTP error');
        return res.json() as Promise<PulseResponse>;
      })
      .then((data) => {
        if (!active) return;
        setHeadline(data.headline);
        setBullets(data.bullets);
        setApiOnline(true);
      })
      .catch(() => {
        if (!active) return;
        setHeadline('Главное за сегодня');
        setBullets(DIGEST[tone]);
        setApiOnline(false);
      });

    return () => {
      active = false;
    };
  }, [tone]);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/api/ideas`)
      .then((res) => {
        if (!res.ok) throw new Error('HTTP error');
        return res.json() as Promise<IdeaItem[]>;
      })
      .then((data) => {
        if (active) setIdeas(data);
      })
      .catch(() => {
        if (active) setIdeas(FALLBACK_IDEAS);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/api/antihype?filter_type=${radarFilter}`)
      .then((res) => {
        if (!res.ok) throw new Error('HTTP error');
        return res.json() as Promise<RadarSignal[]>;
      })
      .then((data) => {
        if (active) setRadar(data);
      })
      .catch(() => {
        if (!active) return;
        setRadar(
          radarFilter === 'all'
            ? FALLBACK_RADAR
            : FALLBACK_RADAR.filter((item) => item.category === radarFilter)
        );
      });

    return () => {
      active = false;
    };
  }, [radarFilter]);

  return (
    <div style={{ background: '#0f172a', color: '#f8fafc', minHeight: '100vh', padding: '16px 16px 80px', fontFamily: 'sans-serif' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>AntiHype • Пульс</h2>
        <span
          style={{
            fontSize: 12,
            color: apiOnline ? '#34d399' : '#cbd5e1',
            background: apiOnline ? '#064e3b' : '#334155',
            padding: '4px 8px',
            borderRadius: 8,
          }}
        >
          {apiOnline ? 'API Live' : 'MVP'}
        </span>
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
            <h3 style={{ marginTop: 0, fontSize: 16 }}>{headline}</h3>
            <ul style={{ paddingLeft: 18, margin: 0, lineHeight: 1.5, color: '#e2e8f0' }}>
              {bullets.map((line, i) => (
                <li key={i} style={{ marginBottom: 8 }}>{line}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {tab === 'ideas' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {ideas.map((idea) => {
            const meta = SIDE_META[idea.side];
            return (
              <div key={idea.ticker} style={{ background: '#1e293b', padding: 16, borderRadius: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div>
                    <strong style={{ fontSize: 16 }}>{idea.ticker}</strong>
                    <span style={{ color: '#94a3b8', fontSize: 13, marginLeft: 8 }}>{idea.name}</span>
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 700, padding: '4px 8px', borderRadius: 8, background: meta.bg, color: meta.color }}>
                    {meta.label}
                  </span>
                </div>
                <p style={{ margin: '0 0 8px', fontSize: 14, color: '#e2e8f0', lineHeight: 1.45 }}>{idea.thesis}</p>
                <p style={{ margin: 0, fontSize: 12, color: '#94a3b8', lineHeight: 1.4 }}>
                  <strong style={{ color: '#cbd5e1' }}>Риск:</strong> {idea.risk}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'antihype' && (
        <div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            {[
              { id: 'all', label: 'Все' },
              { id: 'quiet_panic', label: 'Тихая паника' },
              { id: 'overheated_consensus', label: 'Перегрев' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setRadarFilter(item.id as RadarFilter)}
                style={{
                  flex: 1,
                  padding: '8px 6px',
                  borderRadius: 10,
                  border: 'none',
                  fontSize: 12,
                  cursor: 'pointer',
                  background: radarFilter === item.id ? '#10b981' : '#1e293b',
                  color: radarFilter === item.id ? '#0f172a' : '#cbd5e1',
                  fontWeight: 600,
                }}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {radar.map((item) => {
              const meta = CATEGORY_META[item.category];
              return (
                <div key={item.ticker} style={{ background: '#1e293b', padding: 16, borderRadius: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <div>
                      <strong style={{ fontSize: 16 }}>{item.ticker}</strong>
                      <span style={{ color: '#94a3b8', fontSize: 13, marginLeft: 8 }}>{item.name}</span>
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 700, padding: '4px 8px', borderRadius: 8, background: meta.bg, color: meta.color }}>
                      {meta.label}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: 14, color: '#e2e8f0', lineHeight: 1.45 }}>{item.summary}</p>
                </div>
              );
            })}
          </div>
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