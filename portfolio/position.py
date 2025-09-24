from typing import Optional
from portfolio.data_manager import DataManager


class Position:
    """Represents a single stock holding in a portfolio."""

    def __init__(self, ticker_name: str, shares: float = 0.0):
        self.ticker_name = ticker_name.upper()
        self.shares = shares
        self._data_manager = DataManager()
        
        # Validate ticker using shared data manager
        if not self._data_manager.validate_ticker(self.ticker_name):
            raise ValueError(f"Ticker {self.ticker_name} not found on Yahoo Finance.")
    
    @property
    def ticker(self):
        """Get the ticker object from the shared data manager."""
        return self._data_manager.get_ticker(self.ticker_name)
    
    @property
    def current_price(self) -> Optional[float]:
        """Get the current market price for this position."""
        return self._data_manager.get_current_price(self.ticker_name)
    
    @property
    def market_value(self) -> Optional[float]:
        """Calculate the current market value of this position."""
        price = self.current_price
        return self.shares * price if price is not None else None
    
    def _validate(self):
        """Validate position data."""
        if not isinstance(self.ticker_name, str) or not self.ticker_name:
            raise ValueError("Ticker must be a non-empty string.")
        if not isinstance(self.shares, (int, float)) or self.shares < 0:
            raise ValueError("Shares must be a non-negative number.")
    
    def __repr__(self):
        return f"Position(ticker='{self.ticker_name}', shares={self.shares})"
