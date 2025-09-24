from requests_cache import CachedSession
from yfinance_cache import Ticker
from yfinance.exceptions import YFRateLimitError
from typing import Optional, Dict
from datetime import timedelta
import time


class DataManager:
    """Singleton data manager for cached session and ticker data."""

    _instance: Optional["DataManager"] = None

    def __new__(cls) -> "DataManager":
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def __init__(self):
        # Only initialize once
        if not hasattr(self, "_initialized"):
            self.session = CachedSession(
                "yahoo_finance_cache",
                expire_after=timedelta(hours=1),
            )
            self._tickers: Dict[str, Ticker] = {}
            self._initialized = True

    def get_ticker(self, symbol: str) -> Ticker:
        """Get or create a ticker using the cached session."""
        symbol = symbol.upper()

        if symbol not in self._tickers:
            # Create ticker with cached session
            self._tickers[symbol] = Ticker(symbol, session=self.session)

        return self._tickers[symbol]

    def validate_ticker(self, symbol: str) -> bool:
        """Validate if a ticker exists and has market data."""

        start_time = time.time()

        try:
            ticker = self.get_ticker(symbol)
            # Check if ticker has basic info and current price
            info = ticker.info
            result = info and "regularMarketPrice" in info

            # Log timing for debugging
            elapsed = time.time() - start_time
            print(f"Ticker {symbol} validation took {elapsed:.3f} seconds")

            return result
        except YFRateLimitError:
            print(f"Rate limit exceeded when validating ticker {symbol}.")
            return False
        except Exception:
            return False

    def get_current_price(self, symbol: str) -> Optional[float]:
        """Get current market price for a ticker."""
        try:
            ticker = self.get_ticker(symbol)
            info = ticker.info
            return info.get("regularMarketPrice") if info else None
        except Exception:
            return None

    def get_cache_info(self) -> Dict[str, any]:
        """Get information about the cache status."""
        return self.session.cache

    def clear_cache(self):
        """Clear the request cache (useful for testing)."""
        if hasattr(self.session, "cache"):
            self.session.cache.clear()
        self._tickers.clear()
