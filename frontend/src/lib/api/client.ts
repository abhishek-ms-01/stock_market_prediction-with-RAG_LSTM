import {
  StockDataPoint,
  ChatRequest,
  ChatResponse,
} from './types';

const RAW_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/api\/?$/, '').replace(/\/$/, '');
const API_BASE_URL = `${RAW_URL}/api`;

/**
 * Generic fetch wrapper with error handling
 */
async function fetchAPI<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.detail || `API Error: ${response.status} ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    console.error(`Error fetching ${url}:`, error);
    throw error;
  }
}

// --- API Service Methods ---

export async function fetchStockData(symbol: string, period: string = "6mo"): Promise<StockDataPoint[]> {
  return fetchAPI<StockDataPoint[]>(`/stock-data?ticker=${encodeURIComponent(symbol)}&period=${period}`);
}

export async function fetchForecast(symbol: string, horizon: string = "1d"): Promise<any> {
  return fetchAPI<any>(`/forecast?ticker=${encodeURIComponent(symbol)}&horizon=${horizon}`);
}

export async function fetchRiskMetrics(symbol: string, period: string = "6mo"): Promise<any> {
  return fetchAPI<any>(`/risk?ticker=${encodeURIComponent(symbol)}&period=${period}`);
}

export async function sendChatMessage(request: ChatRequest, ticker: string = "RELIANCE.NS"): Promise<ChatResponse> {
  return fetchAPI<ChatResponse>(`/chat?ticker=${encodeURIComponent(ticker)}`, {
    method: 'POST',
    body: JSON.stringify(request),
  });
}

export async function fetchLiveNews(symbol: string): Promise<any> {
  return fetchAPI<any>(`/live-news?ticker=${encodeURIComponent(symbol)}`);
}

export async function fetchBenchmarks(): Promise<any> {
  return fetchAPI<any>('/benchmark');
}
