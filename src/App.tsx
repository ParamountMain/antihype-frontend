import { useCallback, useEffect, useState } from 'react';

type Tab = 'pulse' | 'ideas' | 'antihype' | 'profile';
type Tone = 'cynic' | 'trader' | 'brief';
type RadarFilter = 'all' | 'quiet_panic' | 'overheated_consensus';
type MarketKey = 'ru_stocks' | 'bonds_deposits' | 'crypto';

interface PulseResponse {
  tone: Tone;
  headline: string;
  bullets: string[];
  source?: string;
  updated_at?: number;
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

interface TgUser {
  id?: number;
  first_name?: string;
  last_name?: string;
  username?: string;
}

interface StoredSettings {
  markets: MarketKey[];
  briefingEnabled: boolean;
  briefingTime: string;
  defaultTone: Tone;
  proEnabled: boolean;
}

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
const SETTINGS_STORAGE_KEY = 'antihype_user_settings_v3';
const DEFAULT_MARKETS: MarketKey[] = ['ru_stocks', 'bonds_deposits'];

const MARKET_OPTIONS: { id: MarketKey; title: string; subtitle: string }[] = [
  {
    id: 'ru_stocks',
    title: 'Акции РФ',
    subtitle: 'Мосбиржа, голубые фишки, дивиденды и отчеты',
  },
  {
    id: 'bonds_deposits',
    title: 'Облигации и вклады',
    subtitle: 'ОФЗ, корпоративный долг, ставка ЦБ и ликвидность',
  },
  {
    id: 'crypto',
    title: 'Криптовалюты',
    subtitle: 'BTC, стейблкоины, рыночные циклы и волатильность',
  },
];

const BRIEFING_TIMES = [
  { id: '08:30', label: '08:30 МСК' },
  { id: '09:30', label: '09:30 МСК' },
  { id: '12:00', label: '12:00 МСК' },
];

const TONE_OPTIONS: { id: Tone; label: string }[] = [
  { id: 'brief', label: 'За 15 сек' },
  { id: 'trader', label: 'Друг-трейдер' },
  { id: 'cynic', label: 'Циничный аналитик' },
];

const PRO_PERKS = [
  'Персональный утренний брифинг в выбранное время',
  'Фокус по выбранным рынкам и фильтрам радара',
  'Мгновенный ручной сброс кэша по кнопке «Обновить»',
];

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

const TAB_TITLES: Record<Tab, string> = {
  pulse: 'Пульс',
  ideas: 'Идеи',
  antihype: 'Анти-хайп',
  profile: 'Профиль',
};

function loadInitialSettings(): StoredSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return {
        markets: DEFAULT_MARKETS,
        briefingEnabled: true,
        briefingTime: '09:30',
        defaultTone: 'brief',
        proEnabled: false,
      };
    }
    const parsed = JSON.parse(raw);
    const validMarkets = Array.isArray(parsed.markets)
      ? parsed.markets.filter(
          (x: unknown): x is MarketKey =>
            x === 'ru_stocks' || x === 'bonds_deposits' || x === 'crypto'
        )
      : DEFAULT_MARKETS;

    const validTone: Tone =
      parsed.defaultTone === 'cynic' ||
      parsed.defaultTone === 'trader' ||
      parsed.defaultTone === 'brief'
        ? parsed.defaultTone
        : 'brief';

    return {
      markets: validMarkets.length > 0 ? validMarkets : DEFAULT_MARKETS,
      briefingEnabled:
        typeof parsed.briefingEnabled === 'boolean' ? parsed.briefingEnabled : true,
      briefingTime:
        typeof parsed.briefingTime === 'string' ? parsed.briefingTime : '09:30',
      defaultTone: validTone,
      proEnabled: Boolean(parsed.proEnabled),
    };
  } catch {
    return {
      markets: DEFAULT_MARKETS,
      briefingEnabled: true,
      briefingTime: '09:30',
      defaultTone: 'brief',
      proEnabled: false,
    };
  }
}

function buildMarketsQuery(markets: MarketKey[]): string {
  return markets.map((m) => `markets=${encodeURIComponent(m)}`).join('&');
}

function formatTime(unixTs?: number): string {
  if (!unixTs) return '';
  const d = new Date(unixTs * 1000);
  return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

export function App() {
  const [initialSettings] = useState<StoredSettings>(loadInitialSettings);

  const [tab, setTab] = useState<Tab>('pulse');
  const [tone, setTone] = useState<Tone>(initialSettings.defaultTone);
  const [radarFilter, setRadarFilter] = useState<RadarFilter>('all');

  const [selectedMarkets, setSelectedMarkets] = useState<MarketKey[]>(
    initialSettings.markets
  );
  const [briefingEnabled, setBriefingEnabled] = useState<boolean>(
    initialSettings.briefingEnabled
  );
  const [briefingTime, setBriefingTime] = useState<string>(
    initialSettings.briefingTime
  );
  const [defaultTone, setDefaultTone] = useState<Tone>(
    initialSettings.defaultTone
  );
  const [proEnabled, setProEnabled] = useState<boolean>(
    initialSettings.proEnabled
  );
  const [prefsStatus, setPrefsStatus] = useState<string>('');

  const [tgUser, setTgUser] = useState<TgUser | null>(null);
  const [headline, setHeadline] = useState('Главное за сегодня');
  const [bullets, setBullets] = useState<string[]>(
    DIGEST[initialSettings.defaultTone]
  );
  const [ideas, setIdeas] = useState<IdeaItem[]>(FALLBACK_IDEAS);
  const [radar, setRadar] = useState<RadarSignal[]>(FALLBACK_RADAR);
  const [apiOnline, setApiOnline] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [updatedLabel, setUpdatedLabel] = useState<string>('');

  useEffect(() => {
    const tg = (window as any).Telegram?.WebApp;
    if (tg) {
      tg.ready();
      tg.expand();
      const user = tg.initDataUnsafe?.user;
      if (user) {
        setTgUser(user);
      }
    }
  }, []);

  useEffect(() => {
    const nextSettings: StoredSettings = {
      markets: selectedMarkets,
      briefingEnabled,
      briefingTime,
      defaultTone,
      proEnabled,
    };
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(nextSettings));
    } catch {
      // Игнорируем ошибки доступа к localStorage
    }

    const controller = new AbortController();
    fetch(`${API_BASE}/api/preferences`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        user_id: tgUser?.id ? String(tgUser.id) : 'guest',
        username: tgUser?.username || null,
        markets: selectedMarkets,
        briefing_enabled: briefingEnabled,
        briefing_time: briefingTime,
        default_tone: defaultTone,
        pro_enabled: proEnabled,
      }),
    })
      .then((res) => {
        if (res.ok) setPrefsStatus('Сохранено');
      })
      .catch(() => {
        // Тихий фолбэк при недоступности сети
      });

    return () => controller.abort();
  }, [
    selectedMarkets,
    briefingEnabled,
    briefingTime,
    defaultTone,
    proEnabled,
    tgUser,
  ]);

  const fetchPulse = useCallback(
    async (
      currentTone: Tone,
      currentMarkets: MarketKey[],
      forceRefresh = false
    ) => {
      try {
        const mq = buildMarketsQuery(currentMarkets);
        const res = await fetch(
          `${API_BASE}/api/pulse?tone=${currentTone}&refresh=${forceRefresh}&${mq}`
        );
        if (!res.ok) throw new Error('HTTP error');
        const data = (await res.json()) as PulseResponse;
        setHeadline(data.headline);
        setBullets(data.bullets);
        setApiOnline(true);
        if (data.updated_at) {
          setUpdatedLabel(formatTime(data.updated_at));
        }
      } catch {
        setHeadline('Главное за сегодня');
        setBullets(DIGEST[currentTone]);
        setApiOnline(false);
      }
    },
    []
  );

  const fetchIdeas = useCallback(
    async (currentMarkets: MarketKey[], forceRefresh = false) => {
      try {
        const mq = buildMarketsQuery(currentMarkets);
        const res = await fetch(
          `${API_BASE}/api/ideas?refresh=${forceRefresh}&${mq}`
        );
        if (!res.ok) throw new Error('HTTP error');
        const data = (await res.json()) as IdeaItem[];
        setIdeas(data);
      } catch {
        setIdeas(FALLBACK_IDEAS);
      }
    },
    []
  );

  const fetchRadar = useCallback(
    async (
      currentFilter: RadarFilter,
      currentMarkets: MarketKey[],
      forceRefresh = false
    ) => {
      try {
        const mq = buildMarketsQuery(currentMarkets);
        const res = await fetch(
          `${API_BASE}/api/antihype?filter_type=${currentFilter}&refresh=${forceRefresh}&${mq}`
        );
        if (!res.ok) throw new Error('HTTP error');
        const data = (await res.json()) as RadarSignal[];
        setRadar(data);
      } catch {
        setRadar(
          currentFilter === 'all'
            ? FALLBACK_RADAR
            : FALLBACK_RADAR.filter((item) => item.category === currentFilter)
        );
      }
    },
    []
  );

  useEffect(() => {
    fetchPulse(tone, selectedMarkets, false);
  }, [tone, selectedMarkets, fetchPulse]);

  useEffect(() => {
    fetchIdeas(selectedMarkets, false);
  }, [selectedMarkets, fetchIdeas]);

  useEffect(() => {
    fetchRadar(radarFilter, selectedMarkets, false);
  }, [radarFilter, selectedMarkets, fetchRadar]);

  const handleManualRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const mq = buildMarketsQuery(selectedMarkets);
      await fetch(`${API_BASE}/api/refresh?${mq}`, { method: 'POST' });
      await Promise.all([
        fetchPulse(tone, selectedMarkets, false),
        fetchIdeas(selectedMarkets, false),
        fetchRadar(radarFilter, selectedMarkets, false),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  const toggleMarket = (market: MarketKey) => {
    setPrefsStatus('');
    setSelectedMarkets((prev) => {
      if (prev.includes(market)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== market);
      }
      return [...prev, market];
    });
  };

  const handleSelectDefaultTone = (nextTone: Tone) => {
    setPrefsStatus('');
    setDefaultTone(nextTone);
    setTone(nextTone);
  };

  const displayName = tgUser
    ? [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' ') || 'Инвестор'
    : 'Гость (браузер)';

  const displayHandle = tgUser?.username
    ? `@${tgUser.username}`
    : tgUser?.id
      ? `ID ${tgUser.id}`
      : 'Откройте в Telegram для автозаполнения профиля';

  return (
    <div
      style={{
        background: '#0f172a',
        color: '#f8fafc',
        minHeight: '100vh',
        padding: '16px 16px 80px',
        fontFamily: 'sans-serif',
      }}
    >
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          marginBottom: 16,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <h2
            style={{
              margin: 0,
              fontSize: 18,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            AntiHype • {TAB_TITLES[tab]}
          </h2>
          {updatedLabel && (
            <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
              Обновлено в {updatedLabel}
            </div>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            flexShrink: 0,
          }}
        >
          <button
            onClick={handleManualRefresh}
            disabled={refreshing}
            title="Сбросить кэш и загрузить свежие новости"
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: '#e2e8f0',
              background: '#1e293b',
              border: '1px solid #334155',
              padding: '5px 9px',
              borderRadius: 8,
              whiteSpace: 'nowrap',
              cursor: refreshing ? 'wait' : 'pointer',
              opacity: refreshing ? 0.65 : 1,
            }}
          >
            {refreshing ? 'Обновляю...' : '↻ Обновить'}
          </button>

          <span
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: apiOnline ? '#34d399' : '#cbd5e1',
              background: apiOnline ? '#064e3b' : '#334155',
              padding: '5px 8px',
              borderRadius: 8,
              whiteSpace: 'nowrap',
            }}
          >
            {apiOnline ? 'API Live' : 'MVP'}
          </span>
        </div>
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
            <ul
              style={{
                paddingLeft: 18,
                margin: 0,
                lineHeight: 1.5,
                color: '#e2e8f0',
              }}
            >
              {bullets.map((line, i) => (
                <li key={i} style={{ marginBottom: 8 }}>
                  {line}
                </li>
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
              <div
                key={idea.ticker}
                style={{ background: '#1e293b', padding: 16, borderRadius: 14 }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 8,
                  }}
                >
                  <div>
                    <strong style={{ fontSize: 16 }}>{idea.ticker}</strong>
                    <span
                      style={{ color: '#94a3b8', fontSize: 13, marginLeft: 8 }}
                    >
                      {idea.name}
                    </span>
                  </div>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '4px 8px',
                      borderRadius: 8,
                      background: meta.bg,
                      color: meta.color,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {meta.label}
                  </span>
                </div>
                <p
                  style={{
                    margin: '0 0 8px',
                    fontSize: 14,
                    color: '#e2e8f0',
                    lineHeight: 1.45,
                  }}
                >
                  {idea.thesis}
                </p>
                <p
                  style={{
                    margin: 0,
                    fontSize: 12,
                    color: '#94a3b8',
                    lineHeight: 1.4,
                  }}
                >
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
                <div
                  key={item.ticker}
                  style={{
                    background: '#1e293b',
                    padding: 16,
                    borderRadius: 14,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 8,
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: 16 }}>{item.ticker}</strong>
                      <span
                        style={{
                          color: '#94a3b8',
                          fontSize: 13,
                          marginLeft: 8,
                        }}
                      >
                        {item.name}
                      </span>
                    </div>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: '4px 8px',
                        borderRadius: 8,
                        background: meta.bg,
                        color: meta.color,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {meta.label}
                    </span>
                  </div>
                  <p
                    style={{
                      margin: 0,
                      fontSize: 14,
                      color: '#e2e8f0',
                      lineHeight: 1.45,
                    }}
                  >
                    {item.summary}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'profile' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div
            style={{
              background: '#1e293b',
              padding: 16,
              borderRadius: 14,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div>
              <div style={{ fontSize: 17, fontWeight: 700 }}>{displayName}</div>
              <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>
                {displayHandle}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {prefsStatus && (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: '#34d399',
                    background: '#064e3b',
                    padding: '4px 8px',
                    borderRadius: 8,
                  }}
                >
                  {prefsStatus}
                </span>
              )}
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: proEnabled ? '#0f172a' : '#cbd5e1',
                  background: proEnabled ? '#10b981' : '#334155',
                  padding: '4px 8px',
                  borderRadius: 8,
                }}
              >
                {proEnabled ? 'PRO' : 'FREE'}
              </span>
            </div>
          </div>

          <div style={{ background: '#1e293b', padding: 16, borderRadius: 14 }}>
            <h3 style={{ margin: '0 0 6px', fontSize: 16 }}>Интересующие рынки</h3>
            <p style={{ margin: '0 0 12px', fontSize: 13, color: '#94a3b8' }}>
              Учитывается при подборе идей и сигналов анти-хайп радара.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {MARKET_OPTIONS.map((opt) => {
                const active = selectedMarkets.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    onClick={() => toggleMarket(opt.id)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      textAlign: 'left',
                      padding: '12px 14px',
                      borderRadius: 12,
                      border: active ? '1px solid #10b981' : '1px solid #334155',
                      background: active ? '#0f172a' : '#162032',
                      color: '#f8fafc',
                      cursor: 'pointer',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600 }}>
                        {opt.title}
                      </div>
                      <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                        {opt.subtitle}
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: '4px 8px',
                        borderRadius: 8,
                        background: active ? '#064e3b' : '#334155',
                        color: active ? '#34d399' : '#94a3b8',
                        marginLeft: 12,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {active ? 'ВКЛ' : 'ВЫКЛ'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ background: '#1e293b', padding: 16, borderRadius: 14 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 8,
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: 16 }}>Утренний брифинг</h3>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                  Краткая сводка перед открытием торгов
                </div>
              </div>

              <button
                onClick={() => {
                  setPrefsStatus('');
                  setBriefingEnabled((v) => !v);
                }}
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  padding: '6px 12px',
                  borderRadius: 10,
                  border: 'none',
                  cursor: 'pointer',
                  background: briefingEnabled ? '#10b981' : '#334155',
                  color: briefingEnabled ? '#0f172a' : '#cbd5e1',
                }}
              >
                {briefingEnabled ? 'Активен' : 'Выкл'}
              </button>
            </div>

            {briefingEnabled && (
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 6 }}>
                  Время доставки
                </div>
                <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                  {BRIEFING_TIMES.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => {
                        setPrefsStatus('');
                        setBriefingTime(t.id);
                      }}
                      style={{
                        flex: 1,
                        padding: '8px 6px',
                        borderRadius: 10,
                        border:
                          briefingTime === t.id
                            ? '1px solid #10b981'
                            : '1px solid #334155',
                        background:
                          briefingTime === t.id ? '#0f172a' : '#162032',
                        color:
                          briefingTime === t.id ? '#34d399' : '#cbd5e1',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 6 }}>
                  Тон подачи по умолчанию
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {TONE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => handleSelectDefaultTone(opt.id)}
                      style={{
                        flex: 1,
                        padding: '8px 6px',
                        borderRadius: 10,
                        border:
                          defaultTone === opt.id
                            ? '1px solid #10b981'
                            : '1px solid #334155',
                        background:
                          defaultTone === opt.id ? '#0f172a' : '#162032',
                        color:
                          defaultTone === opt.id ? '#34d399' : '#cbd5e1',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div
            style={{
              background: '#1e293b',
              padding: 16,
              borderRadius: 14,
              border: proEnabled ? '1px solid #10b981' : '1px solid #334155',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 8,
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: 16 }}>AntiHype Pro</h3>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                  {proEnabled
                    ? 'Расширенный профиль активен'
                    : 'Базовый доступ подключён'}
                </div>
              </div>
              <button
                onClick={() => {
                  setPrefsStatus('');
                  setProEnabled((v) => !v);
                }}
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  padding: '7px 12px',
                  borderRadius: 10,
                  border: 'none',
                  cursor: 'pointer',
                  background: proEnabled ? '#334155' : '#10b981',
                  color: proEnabled ? '#e2e8f0' : '#0f172a',
                }}
              >
                {proEnabled ? 'Отключить Pro' : 'Активировать Pro'}
              </button>
            </div>

            <ul
              style={{
                paddingLeft: 18,
                margin: '10px 0 0',
                fontSize: 13,
                color: '#cbd5e1',
                lineHeight: 1.5,
              }}
            >
              {PRO_PERKS.map((perk, idx) => (
                <li key={idx} style={{ marginBottom: 4 }}>
                  {perk}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <nav
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          background: '#1e293b',
          display: 'flex',
          borderTop: '1px solid #334155',
        }}
      >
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
