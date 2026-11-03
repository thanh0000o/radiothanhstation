// Weather in Brussels from Open-Meteo (free, no key needed), like the weather window on KWSX.

export type Weather = {
  temp: number;
  feels: number;
  wind: number;
  rain: number;
  code: number;
  high: number;
  low: number;
  sunrise: string;
  sunset: string;
  days: { day: string; high: number; low: number; code: number }[];
};

const URL_BXL =
  'https://api.open-meteo.com/v1/forecast?latitude=50.85&longitude=4.35' +
  '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,precipitation_probability' +
  '&daily=temperature_2m_max,temperature_2m_min,weather_code,sunrise,sunset' +
  '&timezone=Europe%2FBrussels&forecast_days=5';

/** WMO weather codes in a few words. */
export const describe = (code: number) => {
  if (code === 0) return 'clear';
  if (code <= 2) return 'partly cloudy';
  if (code === 3) return 'overcast';
  if (code <= 48) return 'fog';
  if (code <= 57) return 'drizzle';
  if (code <= 67) return 'rain';
  if (code <= 77) return 'snow';
  if (code <= 82) return 'showers';
  if (code <= 86) return 'snow showers';
  return 'thunderstorm';
};

/** A small text icon that suits the pixel font. */
export const glyph = (code: number) => {
  if (code === 0) return '☀';
  if (code <= 3) return '☁';
  if (code <= 48) return '▒';
  if (code <= 67 || (code >= 80 && code <= 82)) return '☂';
  if (code <= 86) return '❄';
  return 'ϟ';
};

const time = (iso: string) => iso.slice(11, 16);

export const loadWeather = async (): Promise<Weather> => {
  const res = await fetch(URL_BXL);
  if (!res.ok) throw new Error(String(res.status));
  const d = await res.json();
  const days: string[] = d.daily.time;
  return {
    temp: Math.round(d.current.temperature_2m),
    feels: Math.round(d.current.apparent_temperature),
    wind: Math.round(d.current.wind_speed_10m),
    rain: Math.round(d.current.precipitation_probability ?? 0),
    code: d.current.weather_code,
    high: Math.round(d.daily.temperature_2m_max[0]),
    low: Math.round(d.daily.temperature_2m_min[0]),
    sunrise: time(d.daily.sunrise[0]),
    sunset: time(d.daily.sunset[0]),
    days: days.slice(1).map((day, i) => ({
      day: new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short' }).toLowerCase(),
      high: Math.round(d.daily.temperature_2m_max[i + 1]),
      low: Math.round(d.daily.temperature_2m_min[i + 1]),
      code: d.daily.weather_code[i + 1],
    })),
  };
};
